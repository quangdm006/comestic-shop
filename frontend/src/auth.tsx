// Trạng thái đăng nhập dùng chung cho các trang của shop.
// Lúc mở trang hỏi backend "tôi là ai" (/api/auth/me): cookie phiên là httpOnly
// nên JavaScript không tự biết được đã đăng nhập hay chưa.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type User } from './api.ts';

type Auth = {
  user: User | null;
  ready: boolean; // false trong lúc chờ /api/auth/me lần đầu
  login: (phone: string, password: string) => Promise<User>;
  register: (fullName: string, phone: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api.me().then(r => setUser(r.user)).catch(() => setUser(null)).finally(() => setReady(true));
  }, []);

  const login = useCallback(async (phone: string, password: string) => {
    const { user } = await api.login({ phone, password });
    setUser(user);
    return user;
  }, []);

  const register = useCallback(async (fullName: string, phone: string, password: string) => {
    const { user } = await api.register({ fullName, phone, password });
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(async () => {
    await api.logout().catch(() => {});
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, ready, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải nằm trong <AuthProvider>');
  return ctx;
}
