const AUTH_HUB_ORIGIN = 'https://auth.dunhas.com';
const APP_ID = 'eating-helper';
const TOKEN_STORAGE_KEY = 'dunhas_auth_token';

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  role?: string;
  isAdmin?: boolean;
  providerData?: Array<{ providerId: string }>;
}

export interface SessionConfigResponse {
  ok: boolean;
  authHubOrigin?: string;
  hasServerGeminiKey?: boolean;
  user: User | null;
}

export function captureTokenFromHash(): string | null {
  if (typeof window === 'undefined' || !window.location.hash) return null;
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get('auth_token');
  if (token) {
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // ignore storage errors
    }
    params.delete('auth_token');
    const remaining = params.toString();
    const cleanUrl =
      window.location.pathname + window.location.search + (remaining ? `#${remaining}` : '');
    window.history.replaceState({}, document.title, cleanUrl);
    return token;
  }
  return null;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

class AuthService {
  async getCurrentSession(): Promise<{ user: User | null; hasServerGeminiKey: boolean }> {
    captureTokenFromHash();

    try {
      const res = await fetch('/api/config', {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const json: SessionConfigResponse = await res.json();
        return {
          user: json?.user ?? null,
          hasServerGeminiKey: Boolean(json?.hasServerGeminiKey),
        };
      }
    } catch {
      // fallback below (e.g. bare Vite dev server without Pages Functions)
    }

    try {
      const res = await fetch(`${AUTH_HUB_ORIGIN}/api/auth/me`, {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.user?.id) {
          return {
            user: {
              uid: json.user.id,
              email: json.user.email ?? null,
              displayName: json.user.displayName ?? null,
              photoURL: json.user.avatarUrl ?? null,
              role: json.user.role,
              isAdmin: json.user.role === 'admin',
              providerData: [{ providerId: 'google.com' }],
            },
            hasServerGeminiKey: false,
          };
        }
      }
    } catch {
      // unauthenticated or offline
    }

    return { user: null, hasServerGeminiKey: false };
  }

  async signInWithGoogle(): Promise<void> {
    if (typeof window === 'undefined') return;
    const redirectUri = window.location.href.split('#')[0];
    const loginUrl = `${AUTH_HUB_ORIGIN}/api/auth/google/login?app_id=${encodeURIComponent(APP_ID)}&redirect_uri=${encodeURIComponent(redirectUri)}`;
    window.location.href = loginUrl;
  }

  async signOutUser(): Promise<void> {
    try {
      await fetch(`${AUTH_HUB_ORIGIN}/api/auth/logout`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
    } catch {
      // ignore network failures during logout
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  }
}

export const authService = new AuthService();
