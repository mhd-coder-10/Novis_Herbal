import { create } from 'zustand';
import api from '../services/api';
import { User } from '../types';
import { toast } from './useToastStore';
import { useNotificationStore, setMultipleGuestReads, setDeviceAllReadAt } from './useNotificationStore';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (userData: User, token?: string, silent?: boolean) => void;
  logout: () => Promise<void>;
  updateUser: (userData: Partial<User>) => void;
  loadUser: () => Promise<void>;
}

// Purge all legacy sensitive tokens and leftover storage items from localStorage
const purgeLegacyAuthStorage = () => {
  try {
    localStorage.removeItem('novise_token');
    localStorage.removeItem('auth-storage');
    localStorage.removeItem('persist:auth');
  } catch { }
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null, // Tokens are secured in httpOnly cookies + active memory, never exposed in localStorage
  isAuthenticated: false,
  isLoading: true,

    login: (userData, token, silent = false) => {
      // Purge any residual tokens from localStorage immediately
      purgeLegacyAuthStorage();
      set({ user: userData, token: token || null, isAuthenticated: true, isLoading: false });
      useNotificationStore.getState().closeDrawer();
      useNotificationStore.getState().fetchUserNotifications(userData.email);
      if (!silent) {
        toast.success(`Welcome back, ${userData.name || 'valued customer'}!`, 'Signed In');
      }
    },

      updateUser: (userData) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...userData } : null
        }));
      },

        logout: async () => {
          try {
            const notifState = useNotificationStore.getState();
            const currentNotifs = notifState.notifications;

            // Save ALL current notification IDs as read so they don't show unread for guest
            const allIds = currentNotifs
              .map((n) => String(n._id || (n as any).id || '').trim())
              .filter(Boolean);
            if (allIds.length > 0) {
              setMultipleGuestReads(allIds, new Date().toISOString());
            }

            // ALWAYS stamp deviceAllReadAt so that all notifications up to logout time
            // are treated as "read" for guest view → badge shows 0
            setDeviceAllReadAt(Date.now());
          } catch { }

          try {
            // Call backend to clear the secure httpOnly cookie
            await api.post('/auth/logout').catch(() => { });
          } catch { }

          // Purge any tokens or legacy auth items from localStorage
          purgeLegacyAuthStorage();
          set({ user: null, token: null, isAuthenticated: false, isLoading: false });

          // Clear notifications list and reset count to 0 immediately
          useNotificationStore.getState().closeDrawer();
          useNotificationStore.setState({ notifications: [], unreadCount: 0 });
          toast.info('You have been signed out.', 'Signed Out');
        },

          loadUser: async () => {
            // Purge any lingering tokens from localStorage
            purgeLegacyAuthStorage();

            try {
              // Browser automatically sends httpOnly cookie with request
              const res = await api.get('/auth/me');
              if (res.data?.success && res.data.user) {
                set({ user: res.data.user, token: null, isAuthenticated: true, isLoading: false });
              } else {
                set({ user: null, token: null, isAuthenticated: false, isLoading: false });
              }
            } catch {
              set({ user: null, token: null, isAuthenticated: false, isLoading: false });
            }
          },
}));
