import { APP_ID, authenticateRequest, jsonResponse, safeParseJson } from '../../_lib/auth.js';

const ALLOWED_COLLECTIONS = new Set(['eating_logs', 'food_plan', 'user_settings']);

export async function onRequest({ request, env, params }) {
  try {
    const auth = await authenticateRequest(request, env);
    if (!auth) {
      return jsonResponse({ ok: false, error: 'Authentication required' }, 401);
    }

    const segments = Array.isArray(params.path)
      ? params.path
      : params.path
      ? [params.path]
      : [];
    const collection = segments[0] ? decodeURIComponent(segments[0]) : null;
    const recordKey = segments.length > 1 ? decodeURIComponent(segments.slice(1).join('/')) : null;

    if (!collection || !ALLOWED_COLLECTIONS.has(collection)) {
      return jsonResponse({ ok: false, error: 'Invalid or disallowed collection' }, 400);
    }

    const userId = auth.user.id;
    const method = request.method;
    const url = new URL(request.url);

    // LIST COLLECTION
    if (!recordKey && method === 'GET') {
      const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 1), 500);
      const offset = Math.max(parseInt(url.searchParams.get('offset') || '0', 10) || 0, 0);

      const rows = await env.DB.prepare(
        `SELECT record_key, data, created_at, updated_at, updated_by
         FROM app_records
         WHERE app_id = ?1 AND user_id = ?2 AND collection = ?3
         ORDER BY updated_at DESC LIMIT ?4 OFFSET ?5`
      )
        .bind(APP_ID, userId, collection, limit, offset)
        .all();

      const results = (rows.results || []).map((r) => ({
        key: r.record_key,
        data: safeParseJson(r.data),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        updatedBy: r.updated_by,
      }));

      return jsonResponse({ ok: true, collection, count: results.length, results });
    }

    // GET SINGLE RECORD
    if (recordKey && method === 'GET') {
      const row = await env.DB.prepare(
        `SELECT record_key, data, created_at, updated_at, updated_by
         FROM app_records
         WHERE app_id = ?1 AND user_id = ?2 AND collection = ?3 AND record_key = ?4`
      )
        .bind(APP_ID, userId, collection, recordKey)
        .first();

      if (!row) {
        return jsonResponse({ ok: false, error: 'Record not found' }, 404);
      }

      return jsonResponse({
        ok: true,
        collection,
        key: row.record_key,
        data: safeParseJson(row.data),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        updatedBy: row.updated_by,
      });
    }

    // UPSERT SINGLE RECORD
    if (recordKey && (method === 'PUT' || method === 'POST')) {
      const body = await request.json().catch(() => undefined);
      if (body === undefined) {
        return jsonResponse({ ok: false, error: 'Request body must be valid JSON' }, 400);
      }

      const serialized = JSON.stringify(body);
      const now = Date.now();

      await env.DB.prepare(
        `INSERT INTO app_records (app_id, user_id, collection, record_key, data, created_at, updated_at, updated_by)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?2)
         ON CONFLICT(app_id, user_id, collection, record_key)
         DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
      )
        .bind(APP_ID, userId, collection, recordKey, serialized, now)
        .run();

      return jsonResponse({ ok: true, collection, key: recordKey, data: body, updatedAt: now });
    }

    // DELETE SINGLE RECORD
    if (recordKey && method === 'DELETE') {
      await env.DB.prepare(
        `DELETE FROM app_records
         WHERE app_id = ?1 AND user_id = ?2 AND collection = ?3 AND record_key = ?4`
      )
        .bind(APP_ID, userId, collection, recordKey)
        .run();

      return jsonResponse({ ok: true, collection, key: recordKey, deleted: true });
    }

    return jsonResponse({ ok: false, error: 'Method not supported' }, 405);
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Internal error' }, 500);
  }
}
