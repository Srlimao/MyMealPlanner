import { authenticateRequest, isAdminUser, jsonResponse } from '../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  try {
    const auth = await authenticateRequest(request, env);
    const hasServerGeminiKey = Boolean(env?.GEMINI_API_KEY);

    return jsonResponse({
      ok: true,
      authHubOrigin: 'https://auth.dunhas.com',
      hasServerGeminiKey,
      user: auth
        ? {
            uid: auth.user.id,
            email: auth.user.email,
            displayName: auth.user.displayName,
            photoURL: auth.user.avatarUrl,
            role: auth.user.role,
            isAdmin: isAdminUser(auth.user, env),
            providerData: [{ providerId: 'google.com' }],
          }
        : null,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Internal error' }, 500);
  }
}
