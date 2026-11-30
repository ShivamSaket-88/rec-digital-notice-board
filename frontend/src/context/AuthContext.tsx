import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types';
import { authService } from '../services/authService';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isPrincipal: boolean;
  isHod: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
  refreshUser: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('rec_admin_token');
    const savedUserStr = localStorage.getItem('rec_admin_data');

    if (savedToken && savedUserStr) {
      try {
        const parsedUser = JSON.parse(savedUserStr);
        setToken(savedToken);
        setUser(parsedUser);
      } catch (e) {
        localStorage.removeItem('rec_admin_token');
        localStorage.removeItem('rec_admin_data');
      }
    }
    setLoading(false);
  }, []);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('rec_admin_token', newToken);
    localStorage.setItem('rec_admin_data', JSON.stringify(newUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('rec_admin_token');
    localStorage.removeItem('rec_admin_data');
  };

  const updateUser = (updated: Partial<User>) => {
    if (!user) return;
    const merged = { ...user, ...updated };
    setUser(merged);
    localStorage.setItem('rec_admin_data', JSON.stringify(merged));
  };

  const refreshUser = async () => {
    if (!token) return;
    try {
      const userProfile = await authService.getProfile();
      if (userProfile) {
        setUser(userProfile);
        localStorage.setItem('rec_admin_data', JSON.stringify(userProfile));
      }
    } catch {
      // If unauthorized, token expired or revoked
      logout();
    }
  };

  const isPrincipal = user?.role === 'PRINCIPAL';
  const isHod = user?.role === 'HOD';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        isPrincipal,
        isHod,
        login,
        logout,
        updateUser,
        refreshUser,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
