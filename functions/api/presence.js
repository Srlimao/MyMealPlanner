import { APP_ID, SHARED_USER_ID, authenticateRequest, jsonResponse, safeParseJson } from '../_lib/auth.js';

const COLLECTION = 'eating_users';
const VALID_TIERS = new Set(['free', 'starter', 'pro']);

export async function onRequestGet({ request, env }) {
  try {
    const auth = await authenticateRequest(request, env);
    if (!auth) {
      return jsonResponse({ ok: false, error: 'Authentication required' }, 401);
    }

    const row = await env.DB.prepare(
      `SELECT data FROM app_records
       WHERE app_id = ?1 AND user_id = ?2 AND collection = ?3 AND record_key = ?4`
    )
      .bind(APP_ID, SHARED_USER_ID, COLLECTION, auth.user.id)
      .first();

    return jsonResponse({ ok: true, user: row ? safeParseJson(row.data) : null });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Internal error' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const auth = await authenticateRequest(request, env);
    if (!auth) {
      return jsonResponse({ ok: false, error: 'Authentication required' }, 401);
    }

    const body = await request.json().catch(() => ({}));
    const existingRow = await env.DB.prepare(
      `SELECT data, created_at FROM app_records
       WHERE app_id = ?1 AND user_id = ?2 AND collection = ?3 AND record_key = ?4`
    )
      .bind(APP_ID, SHARED_USER_ID, COLLECTION, auth.user.id)
      .first();

    const existing = existingRow ? safeParseJson(existingRow.data) : null;
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    let nextTier = existing?.tier && VALID_TIERS.has(existing.tier)
      ? existing.tier
      : VALID_TIERS.has(body?.tier)
      ? body.tier
      : 'free';

    if (body?.updateTier === true && VALID_TIERS.has(body?.tier)) {
      nextTier = body.tier;
    }

    const merged = {
      ...(existing || {}),
      uid: auth.user.id,
      email: auth.user.email || existing?.email || 'sem-email@usuario.com',
      displayName: auth.user.displayName || existing?.displayName || auth.user.email?.split('@')[0] || 'Usuário',
      photoURL: auth.user.avatarUrl || existing?.photoURL,
      tier: nextTier,
      chatsToday: typeof body?.chatsToday === 'number' ? body.chatsToday : existing?.chatsToday || 0,
      photosToday: typeof body?.photosToday === 'number' ? body.photosToday : existing?.photosToday || 0,
      createdAt: existing?.createdAt || nowIso,
      lastActive: nowIso,
      updatedAt: nowIso,
    };

    await env.DB.prepare(
      `INSERT INTO app_records (app_id, user_id, collection, record_key, data, created_at, updated_at, updated_by)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7)
       ON CONFLICT(app_id, user_id, collection, record_key)
       DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
    )
      .bind(APP_ID, SHARED_USER_ID, COLLECTION, auth.user.id, JSON.stringify(merged), nowMs, auth.user.id)
      .run();

    return jsonResponse({ ok: true, user: merged });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Internal error' }, 500);
  }
}
