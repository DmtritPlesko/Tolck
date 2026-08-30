import { useEffect, Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

import { ViewSwitcher } from "./components/dashboard/ViewSwitcher";
import { StreakCelebration } from "./components/dashboard/StreakCelebration";
import { LoadingScreen } from "./components/LoadingScreen";
import { CoursesCacheProvider } from "./contexts/CoursesCacheContext";
import {
  DashboardSkeleton,
  CoursesSkeleton,
  EditorSkeleton,
  ProfileSkeleton,
  ReviewSkeleton,
  SimplePageSkeleton,
  AuthSkeleton,
  GuestSkeleton,
} from "./components/skeletons/PageSkeletons";

const LazyRoute = ({
  fallback,
  children,
}: {
  fallback: React.ReactNode;
  children: React.ReactNode;
}) => <Suspense fallback={fallback}>{children}</Suspense>;

// Lazy-loaded page components
const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Courses = lazy(() => import("./pages/Courses"));
const CourseEditor = lazy(() => import("./pages/CourseEditor"));
const Supervisor = lazy(() => import("./pages/Supervisor"));
const GuestLesson = lazy(() => import("./pages/GuestLesson"));
const GuestGame = lazy(() => import("./pages/GuestGame"));
const Review = lazy(() => import("./pages/Review"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const NotFound = lazy(() => import("./pages/NotFound"));
const LanguageRules = lazy(() => import("./pages/LanguageRules"));
const Collections = lazy(() => import("./pages/Collections"));
const ModeratorPopups = lazy(() => import("./pages/ModeratorPopups"));
const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
const Feed = lazy(() => import("./pages/Feed"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const AuthGate = ({ children }: { children: React.ReactNode }) => {
  const { loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return <>{children}</>;
};

const App = () => {
  useEffect(() => {
    const handler = (event: PromiseRejectionEvent) => {
      event.preventDefault();
      console.error("Unhandled promise rejection:", event.reason);
      toast({
        title: "Ошибка",
        description: "Произошла непредвиденная ошибка. Попробуйте ещё раз.",
        variant: "destructive",
      });
    };
    window.addEventListener("unhandledrejection", handler);
    return () => window.removeEventListener("unhandledrejection", handler);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AuthGate>
              <CoursesCacheProvider>
              <Routes>
                <Route path="/" element={<LazyRoute fallback={<LoadingScreen />}><Index /></LazyRoute>} />
                <Route path="/auth" element={<LazyRoute fallback={<AuthSkeleton />}><Auth /></LazyRoute>} />
                <Route path="/dashboard" element={<LazyRoute fallback={<DashboardSkeleton />}><Dashboard /></LazyRoute>} />
                <Route path="/courses" element={<LazyRoute fallback={<CoursesSkeleton />}><Courses /></LazyRoute>} />
                <Route path="/course/:id" element={<LazyRoute fallback={<EditorSkeleton />}><CourseEditor /></LazyRoute>} />
                <Route path="/supervisor" element={<LazyRoute fallback={<EditorSkeleton />}><Supervisor /></LazyRoute>} />
                <Route path="/play/:token" element={<LazyRoute fallback={<GuestSkeleton />}><GuestLesson /></LazyRoute>} />
                <Route path="/game/:token" element={<LazyRoute fallback={<GuestSkeleton />}><GuestGame /></LazyRoute>} />
                <Route path="/review" element={<LazyRoute fallback={<ReviewSkeleton />}><Review /></LazyRoute>} />
                <Route path="/profile" element={<LazyRoute fallback={<ProfileSkeleton />}><Profile /></LazyRoute>} />
                <Route path="/settings" element={<LazyRoute fallback={<SimplePageSkeleton />}><Settings /></LazyRoute>} />
                <Route path="/reset-password" element={<LazyRoute fallback={<SimplePageSkeleton />}><ResetPassword /></LazyRoute>} />
                <Route path="/terms" element={<LazyRoute fallback={<SimplePageSkeleton />}><Terms /></LazyRoute>} />
                <Route path="/privacy" element={<LazyRoute fallback={<SimplePageSkeleton />}><Privacy /></LazyRoute>} />
                <Route path="/language-rules/:profileId" element={<LazyRoute fallback={<SimplePageSkeleton />}><LanguageRules /></LazyRoute>} />
                <Route path="/collections" element={<LazyRoute fallback={<SimplePageSkeleton />}><Collections /></LazyRoute>} />
                <Route path="/feed" element={<LazyRoute fallback={<SimplePageSkeleton />}><Feed /></LazyRoute>} />
                <Route path="/moderator/popups" element={<LazyRoute fallback={<SimplePageSkeleton />}><ModeratorPopups /></LazyRoute>} />
                <Route path="/.lovable/oauth/consent" element={<LazyRoute fallback={<SimplePageSkeleton />}><OAuthConsent /></LazyRoute>} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<LazyRoute fallback={<SimplePageSkeleton />}><NotFound /></LazyRoute>} />
              </Routes>
              
              <ViewSwitcher />
              <StreakCelebration />
              </CoursesCacheProvider>
            </AuthGate>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
