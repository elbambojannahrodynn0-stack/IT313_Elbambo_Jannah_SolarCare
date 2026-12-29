
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import type { Session } from '@supabase/supabase-js';

import { supabase } from '../services/supabase';
import { authService } from '../services/authService';
import type { Profile } from '../types/database';
import { useAuthStore } from '../store/authStore';

interface AuthContextType {
  session: Session | null;
  profile: Profile | null;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

interface AuthProviderProps {
  children?: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const storeInitialize = useAuthStore(
    (state) => state.initialize
  );

  useEffect(() => {
    let isMounted = true;

    async function loadProfile(currentSession: Session | null) {
      if (!currentSession) {
        if (isMounted) {
          setProfile(null);

          useAuthStore.setState({
            session: null,
            profile: null,
          });
        }

        return;
      }

      try {
        const currentProfile =
          await authService.getCurrentProfile();

        if (!isMounted) return;

        setProfile(currentProfile);

        useAuthStore.setState({
          session: currentSession,
          profile: currentProfile,
        });
      } catch (error) {
        console.error('Profile loading error:', error);

        if (isMounted) {
          setProfile(null);
        }
      }
    }

    async function initializeAuth() {
      try {
        await storeInitialize();

        const currentSession =
          await authService.getCurrentSession();

        if (!isMounted) return;

        setSession(currentSession);

        await loadProfile(currentSession);
      } catch (error) {
        console.error(
          'Authentication initialization error:',
          error
        );
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        if (!isMounted) return;

        setSession(newSession);

        if (!newSession) {
          setProfile(null);

          useAuthStore.setState({
            session: null,
            profile: null,
          });
        } else {
          setIsLoading(true);

          void Promise.resolve().then(() => {
            if (isMounted) {
              void loadProfile(newSession).finally(() => {
                if (isMounted) {
                  setIsLoading(false);
                }
              });
            }
          });
        }
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [storeInitialize]);

  return (
    <AuthContext.Provider
      value={{ session, profile, isLoading }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used inside an AuthProvider.'
    );
  }

  return context;
}
