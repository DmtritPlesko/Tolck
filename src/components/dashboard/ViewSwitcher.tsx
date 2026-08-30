import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  MoreHorizontal,
  Home as HomeIcon,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  LucideIcon,
  FolderHeart,
  Shield,
  Rss,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Item = {
  path: string;
  icon: LucideIcon;
  label: string;
  fullLabel?: string;
};

const baseNavItems: Item[] = [
  { path: "/dashboard", icon: LayoutDashboard, label: "Учиться", fullLabel: "Учиться самостоятельно" },
  { path: "/courses", icon: BookOpen, label: "Курсы" },
  { path: "/feed", icon: Rss, label: "Лента" },
  { path: "/collections", icon: FolderHeart, label: "Коллекции" },
];
const teacherOnlyItem: Item = { path: "/supervisor", icon: Users, label: "Управление" };
const moderatorItem: Item = { path: "/moderator/popups", icon: Shield, label: "Модерация", fullLabel: "Модерация окон" };

const SIDEBAR_STATE_KEY = "tolk_sidebar_collapsed";

export function ViewSwitcher() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut } = useAuth();
  const isMobile = useIsMobile();
  const [isTeacher, setIsTeacher] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(SIDEBAR_STATE_KEY) === "1";
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(SIDEBAR_STATE_KEY, collapsed ? "1" : "0");
    }
  }, [collapsed]);

  useEffect(() => {
    if (!user) {
      setIsTeacher(false);
      setIsModerator(false);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      const roles = (data || []).map((r: any) => r.role);
      setIsTeacher(roles.includes("teacher") || roles.includes("parent"));
      setIsModerator(roles.includes("moderator"));
    })();
  }, [user]);

  const path = location.pathname;
  const hidden =
    path === "/" ||
    path === "/auth" ||
    path.startsWith("/play/") ||
    path.startsWith("/game/") ||
    path.startsWith("/course/");

  // Reserve space for the desktop sidebar so it doesn't overlap page content
  useEffect(() => {
    if (typeof document === "undefined") return;
    const shouldReserve = !isMobile && !!user && !hidden;
    document.body.style.paddingLeft = shouldReserve ? (collapsed ? "64px" : "240px") : "";
    return () => {
      document.body.style.paddingLeft = "";
    };
  }, [collapsed, isMobile, user, hidden]);

  if (!user || hidden) return null;

  const navItems: Item[] = [
    ...baseNavItems,
    ...(isTeacher ? [teacherOnlyItem] : []),
    ...(isModerator ? [moderatorItem] : []),
  ];

  const handleSignOut = () => {
    setMoreOpen(false);
    setSignOutDialogOpen(true);
  };

  const confirmSignOut = async () => {
    setSignOutDialogOpen(false);
    await signOut();
    navigate("/");
  };

  const go = (p: string) => {
    setMoreOpen(false);
    navigate(p);
  };

  // ============ MOBILE: floating bottom pill with "Ещё" sheet ============
  if (isMobile) {
    return (
      <>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed left-0 right-0 bottom-4 z-50 flex justify-center px-3"
        >
          <div className="bg-card/95 backdrop-blur-lg rounded-full shadow-2xl border border-border flex p-2 gap-2 w-full max-w-md justify-between">
            {navItems.map(({ path: itemPath, icon: Icon }) => {
              const isActive = location.pathname === itemPath;
              return (
                <button
                  key={itemPath}
                  onClick={() => navigate(itemPath)}
                  className={cn(
                    "flex items-center justify-center rounded-full font-medium transition-all whitespace-nowrap gap-2 px-4 py-3 text-sm flex-1 min-w-0",
                    isActive
                      ? "bg-primary text-white shadow-lg"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="shrink-0 w-5 h-5" />
                </button>
              );
            })}

            <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
              <SheetTrigger asChild>
                <button
                  aria-label="Ещё"
                  className="flex items-center justify-center rounded-full font-medium transition-all whitespace-nowrap text-muted-foreground hover:text-foreground hover:bg-muted gap-2 px-4 py-3 text-sm flex-1 min-w-0"
                >
                  <MoreHorizontal className="shrink-0 w-5 h-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-2xl">
                <SheetHeader>
                  <SheetTitle>Ещё</SheetTitle>
                </SheetHeader>
                <div className="flex flex-col gap-1 mt-4">
                  <button
                    onClick={() => go("/")}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted text-left"
                  >
                    <HomeIcon className="w-5 h-5" />
                    <span className="font-medium">Добро пожаловать</span>
                  </button>
                  <button
                    onClick={() => go("/settings")}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted text-left"
                  >
                    <Settings className="w-5 h-5" />
                    <span className="font-medium">Настройки</span>
                  </button>
                  <button
                    onClick={handleSignOut}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted text-left text-destructive"
                  >
                    <LogOut className="w-5 h-5" />
                    <span className="font-medium">Выйти из аккаунта</span>
                  </button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </motion.div>

        <SignOutDialog
          open={signOutDialogOpen}
          onOpenChange={setSignOutDialogOpen}
          onConfirm={confirmSignOut}
        />
      </>
    );
  }

  // ============ DESKTOP: collapsible left sidebar ============
  const allItems: Item[] = [
    ...navItems,
    { path: "/", icon: HomeIcon, label: "Добро пожаловать" },
    { path: "/settings", icon: Settings, label: "Настройки" },
  ];

  return (
    <>
      <TooltipProvider delayDuration={150}>
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 64 : 240 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed left-0 top-0 bottom-0 z-50 bg-card/95 backdrop-blur-lg border-r border-border shadow-xl flex flex-col"
        >
          {/* Collapse toggle */}
          <div className={cn("flex items-center px-3 py-4 border-b border-border", collapsed ? "justify-center" : "justify-end")}>
            <button
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}
              className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Nav items */}
          <nav className="flex-1 flex flex-col gap-1 p-2 overflow-y-auto">
            {allItems.map(({ path: itemPath, icon: Icon, label, fullLabel }) => {
              const isActive = location.pathname === itemPath;
              const button = (
                <button
                  key={itemPath}
                  onClick={() => navigate(itemPath)}
                  className={cn(
                    "flex items-center rounded-xl font-medium transition-all w-full text-left",
                    collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-3 text-sm",
                    isActive
                      ? "bg-primary text-white shadow-md"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="shrink-0 w-5 h-5" />
                  {!collapsed && <span className="truncate">{fullLabel || label}</span>}
                </button>
              );
              if (collapsed) {
                return (
                  <Tooltip key={itemPath}>
                    <TooltipTrigger asChild>{button}</TooltipTrigger>
                    <TooltipContent side="right">{fullLabel || label}</TooltipContent>
                  </Tooltip>
                );
              }
              return button;
            })}
          </nav>

          {/* Sign out at bottom */}
          <div className="p-2 border-t border-border">
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={handleSignOut}
                    aria-label="Выйти из аккаунта"
                    className="flex items-center justify-center w-full px-2 py-3 rounded-xl text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Выйти из аккаунта</TooltipContent>
              </Tooltip>
            ) : (
              <button
                onClick={handleSignOut}
                className="flex items-center gap-3 px-3 py-3 rounded-xl text-destructive hover:bg-destructive/10 transition-colors w-full text-left text-sm font-medium"
              >
                <LogOut className="w-5 h-5 shrink-0" />
                <span>Выйти из аккаунта</span>
              </button>
            )}
          </div>
        </motion.aside>
      </TooltipProvider>

      <SignOutDialog
        open={signOutDialogOpen}
        onOpenChange={setSignOutDialogOpen}
        onConfirm={confirmSignOut}
      />
    </>
  );
}

function SignOutDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Выйти из аккаунта?</AlertDialogTitle>
          <AlertDialogDescription>
            Вы уверены, что хотите выйти?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Отмена</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            Выйти
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
