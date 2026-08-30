import { create } from 'zustand';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type AppRole = 'student' | 'teacher' | 'parent';

export interface Profile {
  id: string;
  display_name: string;
  xp: number;
  level: number;
  streak_days: number;
  avatar_url: string | null;
  last_activity_at: string | null;
}

export interface DailyGoal {
  targetXp: number;
  earnedXp: number;
  wordsLearned: number;
  exercisesCompleted: number;
}

interface UserState {
  // Auth state
  user: User | null;
  session: Session | null;
  loading: boolean;
  
  // Profile state
  profile: Profile | null;
  role: AppRole | null;
  dailyGoal: DailyGoal;
  
  // Actions
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setLoading: (loading: boolean) => void;
  setProfile: (profile: Profile | null) => void;
  setRole: (role: AppRole | null) => void;
  setDailyGoal: (goal: DailyGoal) => void;
  
  // Async actions
  initialize: () => Promise<() => void>;
  fetchProfile: () => Promise<void>;
  fetchRole: () => Promise<void>;
  fetchDailyGoal: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
  signUp: (email: string, password: string, displayName: string, role?: AppRole) => Promise<{ error: Error | null; user: User | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  reset: () => void;
}

const initialDailyGoal: DailyGoal = {
  targetXp: 50,
  earnedXp: 0,
  wordsLearned: 0,
  exercisesCompleted: 0,
};

export const useUserStore = create<UserState>((set, get) => ({
  user: null,
  session: null,
  loading: true,
  profile: null,
  role: null,
  dailyGoal: initialDailyGoal,

  setUser: (user) => set({ user }),
  setSession: (session) => set({ session }),
  setLoading: (loading) => set({ loading }),
  setProfile: (profile) => set({ profile }),
  setRole: (role) => set({ role }),
  setDailyGoal: (dailyGoal) => set({ dailyGoal }),

  initialize: async () => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        set({ session, user: session?.user ?? null, loading: false });
        
        if (session?.user) {
          // Defer fetching to avoid deadlock
          setTimeout(() => {
            get().fetchProfile();
            get().fetchRole();
            get().fetchDailyGoal();
          }, 0);
        } else {
          get().reset();
        }
      }
    );

    const { data: { session } } = await supabase.auth.getSession();
    set({ session, user: session?.user ?? null, loading: false });

    if (session?.user) {
      await Promise.all([
        get().fetchProfile(),
        get().fetchRole(),
        get().fetchDailyGoal(),
      ]);
    }

    return () => subscription.unsubscribe();
  },

  fetchProfile: async () => {
    const { user } = get();
    if (!user) return;

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (data) {
      set({ profile: data as Profile });
    }
  },

  fetchRole: async () => {
    const { user } = get();
    if (!user) return;

    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    set({ role: (data?.role as AppRole) || 'student' });
  },

  fetchDailyGoal: async () => {
    const { user } = get();
    if (!user) return;

    const today = new Date().toISOString().split('T')[0];
    const { data } = await supabase
      .from('daily_goals')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', today)
      .maybeSingle();

    if (data) {
      set({
        dailyGoal: {
          targetXp: data.target_xp,
          earnedXp: data.earned_xp,
          wordsLearned: data.words_learned,
          exercisesCompleted: data.exercises_completed,
        },
      });
    }
  },

  updateProfile: async (updates) => {
    const { user, profile } = get();
    if (!user || !profile) return;

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id);

    if (!error) {
      set({ profile: { ...profile, ...updates } });
    }
  },

  signUp: async (email, password, displayName, role = 'student') => {
    const redirectUrl = `${window.location.origin}/`;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { display_name: displayName },
      },
    });

    if (!error && data.user) {
      // Role is set by trigger as 'student', update via secure RPC if different
      if (role !== 'student') {
        await supabase.rpc('set_initial_role', {
          _user_id: data.user.id,
          _role: role,
        });
      }
    }

    return { error: error as Error | null, user: data?.user ?? null };
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as Error | null };
  },

  signOut: async () => {
    await supabase.auth.signOut();
    get().reset();
  },

  reset: () => set({
    profile: null,
    role: null,
    dailyGoal: initialDailyGoal,
  }),
}));
