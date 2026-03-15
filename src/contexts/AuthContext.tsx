import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Database } from '../lib/database.types';

type Profile = Database['public']['Tables']['profiles']['Row'];

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, role: 'student' | 'alumni' | 'admin') => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        setUser(session?.user ?? null);
        if (session?.user) {
          await fetchProfile(session.user.id);
        } else {
          setProfile(null);
          setLoading(false);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;

      // Check if user account is approved (only if status column exists)
      if (data && data.status && (data.status === 'pending' || data.status === 'rejected')) {
        // Sign out the user if their account is not approved
        await supabase.auth.signOut();
        setProfile(null);
        setLoading(false);
        return;
      }

      setProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, fullName: string, role: 'student' | 'alumni' | 'admin') => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) throw error;

    if (data.user) {
      // Try to insert with status field first (for new schema)
      let profileData: any = {
        id: data.user.id,
        email,
        full_name: fullName,
        role,
      };

      // Add status field if role is alumni (will fail gracefully if column doesn't exist yet)
      if (role === 'alumni') {
        profileData.status = 'pending';
      } else {
        profileData.status = 'active';
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .insert(profileData);

      if (profileError) {
        // If status column doesn't exist yet, try without it
        if (profileError.message.includes('status')) {
          const fallbackProfileData = {
            id: data.user.id,
            email,
            full_name: fullName,
            role,
          };

          const { error: fallbackError } = await supabase
            .from('profiles')
            .insert(fallbackProfileData);

          if (fallbackError) throw fallbackError;
        } else {
          throw profileError;
        }
      }

      if (role === 'student') {
        await supabase.from('student_profiles').insert({
          user_id: data.user.id,
        });
      } else if (role === 'alumni') {
        await supabase.from('alumni_profiles').insert({
          user_id: data.user.id,
        });
      }
    }
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    if (data.user) {
      // Check profile status after sign in
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      // If status column exists and user is not active, prevent login
      if (profile && profile.status && (profile.status === 'pending' || profile.status === 'rejected')) {
        // Sign out immediately if account is not approved
        await supabase.auth.signOut();
        throw new Error(profile.status === 'pending' ? 'Your account is pending approval from an administrator.' : 'Your account has been rejected.');
      }
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const value = {
    user,
    profile,
    loading,
    signUp,
    signIn,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
