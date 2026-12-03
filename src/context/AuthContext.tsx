import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { saveSession, getSession, clearSession } from '../utils/tokenStorage';

interface AuthContextType {
  token: string | null;
  username: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  loadingAuth: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (data: {
    username: string;
    email: string;
    first_name: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const fetchProfile = useCallback(async (explicitToken?: string) => {
    try {
      const config = explicitToken
        ? { headers: { Authorization: `Bearer ${explicitToken}` } }
        : undefined;
      const res = await api.get('/perfil/', config);
      const adminFlag = Boolean(
        res.data?.is_admin || res.data?.is_staff || res.data?.is_superuser
      );
      setIsAdmin(adminFlag);
      if (res.data?.username) {
        setUsername(res.data.username);
      }
    } catch (error: any) {
      if (error?.response?.status === 401) {
        await clearSession();
        setToken(null);
        setUsername(null);
        setIsAdmin(false);
      }
    }
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const session = await getSession();
        if (session.token && session.username) {
          setToken(session.token);
          setUsername(session.username);
          await fetchProfile(session.token);
        }
      } finally {
        setLoadingAuth(false);
      }
    };
    initAuth();
  }, [fetchProfile]);

  const login = async (user: string, password: string) => {
    const response = await api.post('/token/', {
      username: user.trim(),
      password,
    });
    const accessToken = response.data.access;
    await saveSession(accessToken, user.trim());
    setToken(accessToken);
    setUsername(user.trim());
    await fetchProfile(accessToken);
  };

  const register = async (data: {
    username: string;
    email: string;
    first_name: string;
    password: string;
  }) => {
    await api.post('/registro/', {
      username: data.username.trim(),
      email: data.email.trim(),
      first_name: data.first_name.trim(),
      password: data.password,
    });
    await login(data.username, data.password);
  };

  const logout = async () => {
    await clearSession();
    setToken(null);
    setUsername(null);
    setIsAdmin(false);
  };

  const refreshProfile = async () => {
    if (token) {
      await fetchProfile(token);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        username,
        isAuthenticated: !!token,
        isAdmin,
        loadingAuth,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return context;
}