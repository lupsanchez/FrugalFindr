import { Session, User } from '@supabase/supabase-js';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  hasAcceptedTerms: boolean | null;
  refreshProfile: () => Promise<void>;
  refreshTermsStatus: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TERMS_VERSION = '2026-07-29';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    const userId = session?.user?.id;
    if (!userId) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (!error && data) {
      setProfile(data as Profile);
    }
  };

  const refreshTermsStatus = async () => {
    const userId = session?.user?.id;
    if (!userId) {
      setHasAcceptedTerms(null);
      return;
    }

    const { data, error } = await supabase.rpc('has_accepted_terms', {
      p_user_id: userId,
      p_terms_version: TERMS_VERSION,
    });

    if (!error) {
      setHasAcceptedTerms(data as boolean);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      refreshProfile();
      refreshTermsStatus();
    } else {
      setProfile(null);
      setHasAcceptedTerms(null);
    }
  }, [session?.user?.id]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      hasAcceptedTerms,
      refreshProfile,
      refreshTermsStatus,
      signOut: async () => {
        await supabase.auth.signOut();
        setProfile(null);
        setHasAcceptedTerms(null);
      },
    }),
    [session, profile, loading, hasAcceptedTerms]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
