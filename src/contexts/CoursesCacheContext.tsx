import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface CachedModule {
  id: string;
  title: string;
  description: string | null;
  difficulty: string | null;
  is_public: boolean;
  course_id: string | null;
  cover_image_url: string | null;
  target_language: string;
  word_count?: number;
  lesson_count?: number;
}

export interface CachedCourse {
  id: string;
  name: string;
  description: string | null;
  cover_color: string;
  language_profile_id: string | null;
  modules?: CachedModule[];
  module_count?: number;
  total_words?: number;
}

const STALE_MS = 5 * 60 * 1000;

interface CoursesCacheValue {
  courses: CachedCourse[];
  setCourses: React.Dispatch<React.SetStateAction<CachedCourse[]>>;
  isLoading: boolean;
  isRefreshing: boolean;
  loadError: boolean;
  lastFetchedAt: number | null;
  refresh: (force?: boolean) => Promise<void>;
}

const CoursesCacheContext = createContext<CoursesCacheValue | null>(null);

export const CoursesCacheProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [courses, setCourses] = useState<CachedCourse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);

  // Refs to avoid re-creating `refresh` on every state change (which would cause
  // the auto-fetch effect to loop infinitely).
  const inFlightRef = useRef(false);
  const lastFetchedAtRef = useRef<number | null>(null);
  const coursesCountRef = useRef(0);
  const userIdRef = useRef<string | null>(null);
  const fetchedForUserRef = useRef<string | null>(null);

  useEffect(() => { lastFetchedAtRef.current = lastFetchedAt; }, [lastFetchedAt]);
  useEffect(() => { coursesCountRef.current = courses.length; }, [courses.length]);
  useEffect(() => { userIdRef.current = user?.id ?? null; }, [user]);

  const refresh = useCallback(async (force = false) => {
    const uid = userIdRef.current;
    if (!uid) return;
    if (inFlightRef.current) return;
    const last = lastFetchedAtRef.current;
    if (!force && last && Date.now() - last < STALE_MS) return;

    inFlightRef.current = true;
    const hasData = coursesCountRef.current > 0;
    if (hasData) setIsRefreshing(true);
    else setIsLoading(true);
    setLoadError(false);

    try {
      const [coursesResult, modulesResult] = await Promise.all([
        supabase.rpc("get_courses_with_stats", { _user_id: uid }),
        supabase.rpc("get_modules_with_stats", { _user_id: uid }),
      ]);
      if (coursesResult.error) throw coursesResult.error;
      if (modulesResult.error) throw modulesResult.error;

      const modulesData = (modulesResult.data || []) as Array<any>;
      const modulesByCourse = new Map<string, CachedModule[]>();
      for (const mod of modulesData) {
        if (!mod.course_id) continue;
        const list = modulesByCourse.get(mod.course_id) || [];
        list.push({
          id: mod.id,
          title: mod.title,
          description: mod.description,
          difficulty: mod.difficulty,
          is_public: mod.is_public,
          course_id: mod.course_id,
          cover_image_url: mod.cover_image_url,
          target_language: mod.target_language,
          word_count: Number(mod.word_count),
          lesson_count: Number(mod.lesson_count),
        });
        modulesByCourse.set(mod.course_id, list);
      }

      const next: CachedCourse[] = (coursesResult.data || []).map((c: any) => {
        const modules = modulesByCourse.get(c.id) || [];
        return {
          id: c.id,
          name: c.name,
          description: c.description,
          cover_color: c.cover_color || "#6366f1",
          language_profile_id: c.language_profile_id,
          modules,
          module_count: modules.length,
          total_words: Number(c.total_words),
        };
      });

      setCourses(next);
      setLastFetchedAt(Date.now());
    } catch (e) {
      console.error("Courses cache fetch error:", e);
      if (!hasData) setLoadError(true);
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Initial fetch when user becomes available; reset cache on logout.
  useEffect(() => {
    if (!user) {
      fetchedForUserRef.current = null;
      setCourses([]);
      setLastFetchedAt(null);
      return;
    }
    if (fetchedForUserRef.current !== user.id) {
      fetchedForUserRef.current = user.id;
      void refresh(true);
    }
  }, [user, refresh]);

  return (
    <CoursesCacheContext.Provider
      value={{ courses, setCourses, isLoading, isRefreshing, loadError, lastFetchedAt, refresh }}
    >
      {children}
    </CoursesCacheContext.Provider>
  );
};

export const useCoursesCache = () => {
  const ctx = useContext(CoursesCacheContext);
  if (!ctx) throw new Error("useCoursesCache must be used within CoursesCacheProvider");
  return ctx;
};
