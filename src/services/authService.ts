
import { supabase } from './supabase';
import type { Profile } from '../types/database';

interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
}

interface LoginInput {
  email: string;
  password: string;
}

export const authService = {
  // REGISTER ACCOUNT
  async register(input: RegisterInput) {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        data: {
          full_name: input.fullName.trim(),
        },
      },
    });

    if (error) throw error;

    return data;
  },

  // LOGIN
  async login(input: LoginInput) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.email.trim().toLowerCase(),
      password: input.password,
    });

    if (error) throw error;

    return data;
  },

  // LOGOUT
  async logout() {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;
  },

  // GET CURRENT SESSION
  async getCurrentSession() {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    return data.session;
  },

  // GET CURRENT AUTHENTICATED USER
  async getCurrentUser() {
    const { data, error } = await supabase.auth.getUser();

    if (error) throw error;

    return data.user;
  },

  // GET CURRENT USER PROFILE
  async getCurrentProfile(): Promise<Profile | null> {
    const user = await this.getCurrentUser();

    if (!user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) throw error;

    return data as Profile;
  },
};
