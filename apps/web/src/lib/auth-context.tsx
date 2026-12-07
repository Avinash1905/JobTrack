import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { UserRole } from '@jobtrack/shared';
import { apiRequest } from './api-client';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: string;
  mfaEnabled: boolean;
  organizationId: string | null;
}

export interface AuthState {
  user: AuthUser | null;
  permissions: string[];
  accessToken: string | null;
  refreshToken: string | null;
  loading: boolean;
  pendingMfaChallengeToken: string | null;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<{ mfaRequired: boolean }>;
  completeMfa: (code: string) => Promise<void>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: Exclude<UserRole, 'admin'>;
    organizationName?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<string | null>;
  hasPermission: (permission: string) => boolean;
  hasRole: (roles: readonly UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const ACCESS_KEY = 'jobtrack.access_token';
const REFRESH_KEY = 'jobtrack.refresh_token';

function readStorage(key: string): string | null {
  if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
    return window.localStorage.getItem(key);
  }
  return null;
}

function writeStorage(key: string, value: string | null): void {
  if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    permissions: [],
    accessToken: readStorage(ACCESS_KEY),
    refreshToken: readStorage(REFRESH_KEY),
    loading: Boolean(readStorage(ACCESS_KEY)),
    pendingMfaChallengeToken: null,
  });

  const hydrateUser = useCallback(async (token: string) => {
    try {
      const data = await apiRequest<{ user: AuthUser; permissions: string[] }>('/api/v1/auth/me', {
        token,
      });
      setState((prev) => ({
        ...prev,
        user: data.user,
        permissions: data.permissions,
        accessToken: token,
        loading: false,
      }));
    } catch {
      writeStorage(ACCESS_KEY, null);
      writeStorage(REFRESH_KEY, null);
      setState((prev) => ({
        ...prev,
        user: null,
        permissions: [],
        accessToken: null,
        refreshToken: null,
        loading: false,
      }));
    }
  }, []);

  useEffect(() => {
    if (state.accessToken && !state.user) {
      void hydrateUser(state.accessToken);
    }
  }, [state.accessToken, state.user, hydrateUser]);

  const applyTokens = useCallback(
    async (tokens: { accessToken: string; refreshToken: string; user: AuthUser }) => {
      writeStorage(ACCESS_KEY, tokens.accessToken);
      writeStorage(REFRESH_KEY, tokens.refreshToken);
      setState((prev) => ({
        ...prev,
        user: tokens.user,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        pendingMfaChallengeToken: null,
        loading: false,
      }));
      await hydrateUser(tokens.accessToken);
    },
    [hydrateUser]
  );

  const login = useCallback(
    async (email: string, password: string): Promise<{ mfaRequired: boolean }> => {
      const res = await apiRequest<
        | { status: 'authenticated'; tokens: { accessToken: string; refreshToken: string; user: AuthUser } }
        | { status: 'mfa_required'; challengeToken: string }
      >('/api/v1/auth/login', {
        method: 'POST',
        body: { email, password, deviceLabel: 'Web Browser' },
      });

      if (res.status === 'mfa_required') {
        setState((prev) => ({ ...prev, pendingMfaChallengeToken: res.challengeToken }));
        return { mfaRequired: true };
      }

      await applyTokens(res.tokens);
      return { mfaRequired: false };
    },
    [applyTokens]
  );

  const completeMfa = useCallback(
    async (code: string) => {
      if (!state.pendingMfaChallengeToken) {
        throw new Error('No MFA challenge active');
      }
      const res = await apiRequest<{
        status: 'authenticated';
        tokens: { accessToken: string; refreshToken: string; user: AuthUser };
      }>('/api/v1/auth/mfa/challenge', {
        method: 'POST',
        body: {
          challengeToken: state.pendingMfaChallengeToken,
          code,
          deviceLabel: 'Web Browser',
        },
      });
      await applyTokens(res.tokens);
    },
    [state.pendingMfaChallengeToken, applyTokens]
  );

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      fullName: string;
      role: Exclude<UserRole, 'admin'>;
      organizationName?: string;
    }) => {
      await apiRequest('/api/v1/auth/register', { method: 'POST', body: payload });
      await login(payload.email, payload.password);
    },
    [login]
  );

  const logout = useCallback(async () => {
    if (state.accessToken) {
      try {
        await apiRequest('/api/v1/auth/logout', { method: 'POST', token: state.accessToken });
      } catch {
        // Ignore network errors during local logout
      }
    }
    writeStorage(ACCESS_KEY, null);
    writeStorage(REFRESH_KEY, null);
    setState({
      user: null,
      permissions: [],
      accessToken: null,
      refreshToken: null,
      loading: false,
      pendingMfaChallengeToken: null,
    });
  }, [state.accessToken]);

  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (!state.refreshToken) return null;
    try {
      const data = await apiRequest<{ accessToken: string; refreshToken: string; user: AuthUser }>(
        '/api/v1/auth/refresh',
        { method: 'POST', body: { refreshToken: state.refreshToken } }
      );
      await applyTokens(data);
      return data.accessToken;
    } catch {
      await logout();
      return null;
    }
  }, [state.refreshToken, applyTokens, logout]);

  const hasPermission = useCallback(
    (permission: string) => {
      if (!state.user) return false;
      if (state.user.role === 'admin') return true;
      return state.permissions.includes(permission);
    },
    [state.user, state.permissions]
  );

  const hasRole = useCallback(
    (roles: readonly UserRole[]) => {
      if (!state.user) return false;
      if (state.user.role === 'admin') return true;
      return roles.includes(state.user.role);
    },
    [state.user]
  );

  return (
    <AuthContext.Provider
      value={{
        ...state,
        login,
        completeMfa,
        register,
        logout,
        refreshSession,
        hasPermission,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
