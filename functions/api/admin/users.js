import { APP_ID, SHARED_USER_ID, authenticateRequest, isAdminUser, jsonResponse, safeParseJson } from '../../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  try {
    const auth = await authenticateRequest(request, env);
    if (!auth) {
      return jsonResponse({ ok: false, error: 'Authentication required' }, 401);
    }
    if (!isAdminUser(auth.user, env)) {
      return jsonResponse({ ok: false, error: 'Admin role required' }, 403);
    }

    const rows = await env.DB.prepare(
      `SELECT record_key, data, created_at, updated_at
       FROM app_records
       WHERE app_id = ?1 AND user_id = ?2 AND collection = 'eating_users'
       ORDER BY updated_at DESC`
    )
      .bind(APP_ID, SHARED_USER_ID)
      .all();

    const results = (rows.results || []).map((r) => ({
      key: r.record_key,
      data: safeParseJson(r.data),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));

    return jsonResponse({ ok: true, count: results.length, results });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Internal error' }, 500);
  }
}
