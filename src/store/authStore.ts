import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '../types/database';
import { authService } from '../services/authService';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  isLoading: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  profile: null,
  isLoading: false,
  error: null,

  initialize: async () => {
    set({ isLoading: true, error: null });

    try {
      const session = await authService.getCurrentSession();

      if (!session) {
        set({ session: null, profile: null });
        return;
      }

      const profile = await authService.getCurrentProfile();

      set({ session, profile });
    } catch (error) {
      set({
        error:
          error instanceof Error
            ? error.message
            : 'Failed to initialize authentication.',
      });
    } finally {
      set({ isLoading: false });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });

    try {
      const data = await authService.login({ email, password });
      const profile = await authService.getCurrentProfile();

      set({
        session: data.session,
        profile,
      });
    } catch (error) {
      set({
        error:
          error instanceof Error
            ? error.message
            : 'Login failed.',
      });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  register: async (fullName, email, password) => {
    set({ isLoading: true, error: null });

    try {
      const data = await authService.register({
        fullName,
        email,
        password,
      });

      if (data.session) {
        const profile = await authService.getCurrentProfile();
        set({
          session: data.session,
          profile,
        });
      }
    } catch (error) {
      set({
        error:
          error instanceof Error
            ? error.message
            : 'Registration failed.',
      });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    set({ isLoading: true, error: null });

    try {
      await authService.logout();
      set({ session: null, profile: null });
    } catch (error) {
      set({
        error:
          error instanceof Error
            ? error.message
            : 'Logout failed.',
      });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  clearError: () => set({ error: null }),
}));
