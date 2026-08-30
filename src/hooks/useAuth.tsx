import { createContext, useContext, useEffect, useState, useRef, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase, SUPABASE_STORAGE_KEY } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: Error | null; user: User | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null; data?: unknown }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const manualSignOutRef = useRef(false);
  const hadUserRef = useRef(false);

  const currentUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    // Check for existing session FIRST and set initial loading state
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      currentUserIdRef.current = session?.user?.id ?? null;
      if (session?.user) hadUserRef.current = true;
      setLoading(false);

      // Fire-and-forget warm-up only after auth storage has been restored,
      // so authenticated queries cannot race ahead of session initialization.
      supabase.from("profiles").select("id").limit(1).then(() => {});
    });

    // Then subscribe to subsequent auth changes (no loading toggle)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        const newUserId = session?.user?.id ?? null;
        const prevUserId = currentUserIdRef.current;

        // Detect silent account switch (another tab logged in as someone else,
        // or storage was overwritten by a different Lovable project on the same origin).
        if (
          (event === "TOKEN_REFRESHED" || event === "USER_UPDATED" || event === "SIGNED_IN") &&
          prevUserId &&
          newUserId &&
          prevUserId !== newUserId &&
          !manualSignOutRef.current
        ) {
          toast.error("Обнаружена смена аккаунта", {
            description: "Перезагружаем страницу…",
            duration: 4000,
          });
          setTimeout(() => window.location.reload(), 300);
          return;
        }

        currentUserIdRef.current = newUserId;

        // Avoid churning state (and cascading re-renders that can dismiss
        // open dialogs like the Lesson Lab / Editor) when the auth event is
        // just a background token refresh for the same user.
        const isSameUser =
          prevUserId && newUserId && prevUserId === newUserId;
        const isNoiseEvent =
          event === "TOKEN_REFRESHED" ||
          event === "INITIAL_SESSION" ||
          (event === "SIGNED_IN" && isSameUser);

        if (!isNoiseEvent || !isSameUser) {
          setSession(session);
          setUser(session?.user ?? null);
        }

        if (session?.user) {
          hadUserRef.current = true;
        }

        // Unexpected sign-out (e.g. refresh token invalidated mid-lesson):
        // tell the user what happened instead of silently "crashing" to /auth.
        if (event === "SIGNED_OUT" && hadUserRef.current && !manualSignOutRef.current) {
          hadUserRef.current = false;
          toast.error("Сессия истекла", {
            description: "Пожалуйста, войдите снова, чтобы продолжить.",
            duration: 8000,
          });
        }
        if (event === "SIGNED_OUT") {
          hadUserRef.current = false;
          manualSignOutRef.current = false;
        }
      }
    );

    // Cross-tab sync: another tab changed the Supabase session in localStorage.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SUPABASE_STORAGE_KEY) return;
      supabase.auth.getUser().then(({ data }) => {
        const remoteId = data.user?.id ?? null;
        if (remoteId !== currentUserIdRef.current) {
          window.location.reload();
        }
      }).catch(() => {});
    };
    window.addEventListener("storage", onStorage);

    // When the tab regains focus, verify the session still matches.
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      supabase.auth.getUser().then(({ data }) => {
        const remoteId = data.user?.id ?? null;
        if (currentUserIdRef.current && remoteId && remoteId !== currentUserIdRef.current) {
          window.location.reload();
        }
      }).catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const signUp = async (email: string, password: string, displayName: string) => {
    const redirectUrl = `${window.location.origin}/`;
    const normalizedEmail = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          display_name: displayName,
        },
      },
    });
    
    return { error: error as Error | null, user: data?.user ?? null };
  };

  const signIn = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    manualSignOutRef.current = false;
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    return { error: error as Error | null, data };
  };

  const signOut = async () => {
    manualSignOutRef.current = true;
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
