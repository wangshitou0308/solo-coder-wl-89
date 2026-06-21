import { create } from 'zustand';
import { api, type User } from '@/lib/api';

interface AppState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  notification: { type: 'success' | 'error' | 'info'; message: string } | null;

  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  checkAuth: () => Promise<void>;
  setNotification: (notification: { type: 'success' | 'error' | 'info'; message: string } | null) => void;
  clearNotification: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  isAuthenticated: false,
  loading: true,
  notification: null,

  login: async (username: string, password: string) => {
    const res = await api.auth.login({ username, password });
    if (res.success && res.data) {
      const userData = res.data as User;
      localStorage.setItem('userId', String(userData.id));
      set({ user: userData, isAuthenticated: true });
      return true;
    }
    set({
      notification: { type: 'error', message: res.error || '登录失败' },
    });
    return false;
  },

  logout: () => {
    localStorage.removeItem('userId');
    set({ user: null, isAuthenticated: false });
  },

  checkAuth: async () => {
    const userId = localStorage.getItem('userId');
    if (!userId) {
      set({ loading: false });
      return;
    }
    const res = await api.auth.me();
    if (res.success && res.data) {
      set({ user: res.data as User, isAuthenticated: true, loading: false });
    } else {
      localStorage.removeItem('userId');
      set({ loading: false });
    }
  },

  setNotification: (notification) => set({ notification }),
  clearNotification: () => set({ notification: null }),
}));
