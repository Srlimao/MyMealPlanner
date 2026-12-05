import { APP_ID, SHARED_USER_ID, authenticateRequest, isAdminUser, jsonResponse, safeParseJson } from '../../../_lib/auth.js';

const VALID_TIERS = new Set(['free', 'starter', 'pro']);

export async function onRequestPatch({ request, env, params }) {
  try {
    const auth = await authenticateRequest(request, env);
    if (!auth) {
      return jsonResponse({ ok: false, error: 'Authentication required' }, 401);
    }
    if (!isAdminUser(auth.user, env)) {
      return jsonResponse({ ok: false, error: 'Admin role required' }, 403);
    }

    const targetUid = decodeURIComponent(String(params.uid || '')).trim();
    if (!targetUid) {
      return jsonResponse({ ok: false, error: 'Missing uid' }, 400);
    }

    const body = await request.json().catch(() => ({}));
    const existingRow = await env.DB.prepare(
      `SELECT data FROM app_records
       WHERE app_id = ?1 AND user_id = ?2 AND collection = 'eating_users' AND record_key = ?3`
    )
      .bind(APP_ID, SHARED_USER_ID, targetUid)
      .first();

    const existing = existingRow ? safeParseJson(existingRow.data) : null;
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    const updated = {
      ...(existing || {
        uid: targetUid,
        email: 'usuario@dunhas.com',
        displayName: 'Usuário',
        tier: 'free',
        chatsToday: 0,
        photosToday: 0,
        createdAt: nowIso,
      }),
      lastActive: nowIso,
    };

    if (VALID_TIERS.has(body?.tier)) {
      updated.tier = body.tier;
    }
    if (body?.resetQuotas === true) {
      updated.chatsToday = 0;
      updated.photosToday = 0;
    }

    await env.DB.prepare(
      `INSERT INTO app_records (app_id, user_id, collection, record_key, data, created_at, updated_at, updated_by)
       VALUES (?1, ?2, 'eating_users', ?3, ?4, ?5, ?5, ?6)
       ON CONFLICT(app_id, user_id, collection, record_key)
       DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
    )
      .bind(APP_ID, SHARED_USER_ID, targetUid, JSON.stringify(updated), nowMs, auth.user.id)
      .run();

    return jsonResponse({ ok: true, user: updated });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Internal error' }, 500);
  }
}
