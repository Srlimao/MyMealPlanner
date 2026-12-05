import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import { User, authService } from './authService';
import { jsonDbService } from '../../shared/services/jsonDbService';
import { adminService } from '../admin/adminService';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  hasServerGeminiKey: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [hasServerGeminiKey, setHasServerGeminiKey] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      // Check for E2E test mock session
      const e2eMock = typeof window !== 'undefined' ? localStorage.getItem('eh_e2e_user') : null;
      if (e2eMock) {
        try {
          const mockUser = JSON.parse(e2eMock) as User;
          if (!mounted) return;
          setUser(mockUser);
          jsonDbService.setUserId(mockUser.uid);
          adminService.recordUserPresence(mockUser);
          setLoading(false);
          return;
        } catch {
          // ignore invalid mock JSON
        }
      }

      // Check for guest mode
      const isGuest = typeof window !== 'undefined' ? localStorage.getItem('eh_guest_mode') === 'true' : false;
      if (isGuest) {
        const guestUser: User = {
          uid: 'guest_user',
          email: 'guest@eatinghelper.local',
          displayName: 'Convidado',
          photoURL: null,
        };
        if (!mounted) return;
        setUser(guestUser);
        jsonDbService.setUserId('guest_user');
        setLoading(false);
        return;
      }

      const session = await authService.getCurrentSession();
      if (!mounted) return;

      setHasServerGeminiKey(session.hasServerGeminiKey);
      jsonDbService.setHasServerGeminiKey(session.hasServerGeminiKey);

      if (session.user) {
        setUser(session.user);
        jsonDbService.setUserId(session.user.uid);
        await jsonDbService.autoMigrateLegacyData(session.user.uid);
        adminService.recordUserPresence(session.user);
      } else {
        setUser(null);
        jsonDbService.setUserId(null);
      }

      setLoading(false);
    };

    init();
    return () => {
      mounted = false;
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await authService.signInWithGoogle();
  }, []);

  const continueAsGuest = useCallback(() => {
    const guestUser: User = {
      uid: 'guest_user',
      email: 'guest@eatinghelper.local',
      displayName: 'Convidado',
      photoURL: null,
    };
    if (typeof window !== 'undefined') {
      localStorage.setItem('eh_guest_mode', 'true');
    }
    setUser(guestUser);
    jsonDbService.setUserId('guest_user');
    setLoading(false);
  }, []);

  const signOut = useCallback(async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('eh_e2e_user');
      localStorage.removeItem('eh_guest_mode');
    }
    await authService.signOutUser();
    setUser(null);
    jsonDbService.setUserId(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isConfigured: true,
      hasServerGeminiKey,
      signInWithGoogle,
      signOut,
      continueAsGuest,
    }),
    [user, loading, hasServerGeminiKey, signInWithGoogle, signOut, continueAsGuest]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
