export const APP_ID = 'eating-helper';
export const SHARED_USER_ID = '__SHARED__';
const SESSION_COOKIE_NAME = 'dunhas_session';

export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function extractRawToken(request) {
  const authHeader = request.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieHeader = request.headers.get('Cookie') || '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export async function authenticateRequest(request, env) {
  if (!env?.DB) return null;
  const rawToken = extractRawToken(request);
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const now = Date.now();

  const row = await env.DB.prepare(
    `SELECT s.token_hash, s.app_id, s.expires_at,
            u.id, u.email, u.display_name, u.avatar_url, u.role, u.status
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?1 AND s.expires_at > ?2`
  )
    .bind(tokenHash, now)
    .first();

  if (!row || row.status === 'blocked') {
    return null;
  }

  return {
    tokenHash: row.token_hash,
    sessionAppId: row.app_id,
    expiresAt: row.expires_at,
    user: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      role: row.role,
      status: row.status,
    },
  };
}

export function isAdminUser(user, env) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const lower = String(user.email || '').toLowerCase().trim();
  if (!lower) return false;
  const rawList = env?.ADMIN_EMAILS || 'w.back93@gmail.com,admin@dunhas.com';
  const allowed = String(rawList)
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(lower);
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function safeParseJson(str) {
  if (typeof str !== 'string') return str;
  try {
    return JSON.parse(str);
  } catch {
    return str;
  }
}
