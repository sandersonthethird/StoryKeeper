import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import type { User as DatabaseUser } from '../types/database';

interface AuthContextType {
  user: User | null;
  profile: DatabaseUser | null;
  needsProfileSetup: boolean;
  signUp: (email: string, password: string, firstName: string, lastName: string, dateOfBirth: string) => Promise<{ error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  completeProfileSetup: (firstName: string, lastName: string, dateOfBirth: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<DatabaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsProfileSetup, setNeedsProfileSetup] = useState(false);

  useEffect(() => {
    // Get initial session
    const initializeAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchProfile(session.user.id);
      }
      setLoading(false);
    };
    
    initializeAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchProfile(session.user.id);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching profile:', error);
        setProfile(null);
        return;
      }

      if (!data) {
        console.log('No profile found for authenticated user:', userId, 'Creating profile...');
        // User exists in auth but no profile - require setup
        setProfile(null);
        setNeedsProfileSetup(true);
        return;
      }

      setProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
      setProfile(null);
    }
  };

  const signUp = async (email: string, password: string, firstName: string, lastName: string, dateOfBirth: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) {
        // If user already exists, return a specific error type
        if (error.message?.includes('User already registered') || 
            error.message?.includes('already been registered') ||
            error.code === 'user_already_exists') {
          return { error: { ...error, isExistingUser: true } };
        }
        return { error };
      }

      if (data.user) {
        // Create profile in users table
        const { data: newProfile, error: profileError } = await supabase
          .from('users')
          .insert({
            id: data.user.id,
            email: data.user.email!,
            first_name: firstName,
            last_name: lastName,
            date_of_birth: dateOfBirth,
          })
          .select()
          .single();

        if (profileError) {
          console.error('Error creating profile:', profileError);
          // If profile creation fails, sign out the user to prevent partial state
          await supabase.auth.signOut();
          return { error: profileError };
        }

        // Set the profile immediately after successful creation
        if (newProfile) {
          setProfile(newProfile);
        }
      }

      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { error };
    } catch (error) {
      return { error };
    }
  };

  const completeProfileSetup = async (firstName: string, lastName: string, dateOfBirth: string) => {
    if (!user) {
      return { error: { message: 'No authenticated user found' } };
    }

    try {
      const { data: newProfile, error } = await supabase
        .from('users')
        .insert({
          id: user.id,
          email: user.email!,
          first_name: firstName,
          last_name: lastName,
          date_of_birth: dateOfBirth,
        })
        .select()
        .single();

      if (error) {
        console.error('Error completing profile setup:', error);
        return { error };
      }

      if (newProfile) {
        setProfile(newProfile);
        setNeedsProfileSetup(false);
      }

      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      needsProfileSetup,
      signUp,
      signIn,
      completeProfileSetup,
      signOut,
      loading,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};