import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ratings, setRatings] = useState([]);
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiFetch('/api/users/me');
      setUser(data.user);
      setRatings(data.ratings || []);
      setPreferences(data.preferences || null);
      return data;
    } catch {
      setUser(null);
      setRatings([]);
      setPreferences(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (credentials) => {
    await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    return refreshMe();
  };

  const register = async (payload) => {
    await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return refreshMe();
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setRatings([]);
      setPreferences(null);
    }
  };

  const logoutAll = async () => {
    try {
      await apiFetch('/api/auth/logout-all', { method: 'POST' });
    } finally {
      setUser(null);
      setRatings([]);
      setPreferences(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ratings,
        preferences,
        loading,
        login,
        register,
        logout,
        logoutAll,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
