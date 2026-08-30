import { Skeleton } from "@/components/ui/skeleton";

/**
 * Skeleton screens for lazy-loaded routes.
 * Mimic page layout for perceived performance, no spinners.
 */

const PrimaryShell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-primary pb-20">{children}</div>
);

const PrimaryHeader = () => (
  <header className="px-4 sm:px-6 py-3 sm:py-4">
    <div className="max-w-6xl mx-auto flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Skeleton className="w-9 h-9 rounded-full bg-white/20" />
        <Skeleton className="h-6 w-28 bg-white/20" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-9 w-24 rounded-full bg-white/20 hidden sm:block" />
        <Skeleton className="w-9 h-9 rounded-full bg-white/20" />
        <Skeleton className="w-9 h-9 rounded-full bg-white/20" />
      </div>
    </div>
  </header>
);

export const DashboardSkeleton = () => (
  <PrimaryShell>
    <PrimaryHeader />
    <main className="px-3 sm:px-6 py-4 sm:py-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 sm:gap-5 mb-6 sm:mb-8">
          <Skeleton className="h-24 w-24 sm:h-48 sm:w-48 rounded-2xl bg-white/20 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 sm:h-10 w-3/4 bg-white/20" />
            <Skeleton className="h-4 sm:h-5 w-1/2 bg-white/20" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6 sm:mb-8">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 sm:h-32 rounded-2xl bg-white/20" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="lg:col-span-2 space-y-4 sm:space-y-6">
            <Skeleton className="h-32 rounded-3xl bg-white/20" />
            <div className="grid sm:grid-cols-2 gap-4">
              <Skeleton className="h-40 rounded-3xl bg-white/20" />
              <Skeleton className="h-40 rounded-3xl bg-white/20" />
            </div>
            <Skeleton className="h-48 rounded-3xl bg-white/20" />
          </div>
          <div className="space-y-4 sm:space-y-6">
            <Skeleton className="h-40 rounded-3xl bg-white/20" />
            <Skeleton className="h-56 rounded-3xl bg-white/20" />
          </div>
        </div>
      </div>
    </main>
  </PrimaryShell>
);

export const CoursesSkeleton = () => (
  <PrimaryShell>
    <PrimaryHeader />
    <main className="px-3 sm:px-6 py-4 sm:py-8">
      <div className="max-w-6xl mx-auto">
        <Skeleton className="h-10 w-64 mb-6 bg-white/20" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-3xl bg-white/20" />
          ))}
        </div>
      </div>
    </main>
  </PrimaryShell>
);

export const EditorSkeleton = () => (
  <div className="min-h-screen bg-background pb-20">
    <header className="border-b px-4 sm:px-6 py-3">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </div>
    </header>
    <main className="px-4 sm:px-6 py-6 max-w-6xl mx-auto space-y-4">
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="space-y-3">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      </div>
    </main>
  </div>
);

export const ProfileSkeleton = () => (
  <PrimaryShell>
    <PrimaryHeader />
    <div className="px-4 max-w-lg mx-auto space-y-4">
      <Skeleton className="h-44 rounded-3xl bg-white/20" />
      <Skeleton className="h-28 rounded-3xl bg-white/20" />
      <Skeleton className="h-12 rounded-2xl bg-white/20" />
      <Skeleton className="h-12 rounded-2xl bg-white/20" />
    </div>
  </PrimaryShell>
);

export const ReviewSkeleton = () => (
  <PrimaryShell>
    <PrimaryHeader />
    <div className="px-4 mb-6">
      <Skeleton className="h-2 w-full bg-white/20" />
    </div>
    <div className="px-4 max-w-lg mx-auto">
      <Skeleton className="h-80 rounded-3xl bg-white/20" />
    </div>
  </PrimaryShell>
);

export const SimplePageSkeleton = () => (
  <div className="min-h-screen bg-background pb-20 px-4 sm:px-6 py-6">
    <div className="max-w-3xl mx-auto space-y-4">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-6 w-5/6" />
      <Skeleton className="h-6 w-4/6" />
      <Skeleton className="h-64 w-full rounded-2xl mt-4" />
    </div>
  </div>
);

export const AuthSkeleton = () => (
  <div className="min-h-screen bg-primary flex items-center justify-center p-4">
    <div className="w-full max-w-md space-y-4">
      <Skeleton className="h-12 w-48 mx-auto bg-white/20" />
      <Skeleton className="h-96 w-full rounded-3xl bg-white/20" />
    </div>
  </div>
);

export const GuestSkeleton = () => (
  <PrimaryShell>
    <div className="px-4 py-6 max-w-2xl mx-auto space-y-4">
      <Skeleton className="h-10 w-3/4 bg-white/20" />
      <Skeleton className="h-2 w-full bg-white/20" />
      <Skeleton className="h-96 w-full rounded-3xl bg-white/20" />
    </div>
  </PrimaryShell>
);
