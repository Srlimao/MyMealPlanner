import { authenticateRequest, jsonResponse } from '../_lib/auth.js';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const ALLOWED_MODELS = new Set([
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemma-4-26b-a4b-it',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
]);

export async function onRequestPost({ request, env }) {
  try {
    const userKey = (request.headers.get('X-User-Gemini-Key') || '').trim();
    const serverKey = (env?.GEMINI_API_KEY || '').trim();

    if (!userKey) {
      const auth = await authenticateRequest(request, env);
      if (!auth) {
        return jsonResponse({ ok: false, error: 'Authentication required to use server Gemini key' }, 401);
      }
      if (!serverKey) {
        return jsonResponse(
          { error: { message: 'Nenhuma chave API Gemini configurada no servidor ou nas Configurações.' } },
          400
        );
      }
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ ok: false, error: 'Invalid JSON request body' }, 400);
    }

    const model = String(body.model || '').trim();
    if (!ALLOWED_MODELS.has(model)) {
      return jsonResponse({ ok: false, error: `Unsupported model: ${model}` }, 400);
    }

    const apiKey = userKey || serverKey;
    const payload = { contents: body.contents };
    if (body.systemInstruction) payload.systemInstruction = body.systemInstruction;
    if (body.generationConfig) payload.generationConfig = body.generationConfig;

    const upstream = await fetch(`${GEMINI_API_URL}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return jsonResponse({ error: { message: err?.message || 'Gemini proxy error' } }, 500);
  }
}
