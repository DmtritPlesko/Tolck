import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Home, BookOpen, RefreshCw, User, MoreHorizontal, Settings, LogOut, Home as HomeIcon, FolderHeart } from "lucide-react";
import { motion } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/hooks/useAuth";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const navItems = [
  { path: "/dashboard", icon: Home, label: "Главная" },
  { path: "/courses", icon: BookOpen, label: "Курсы" },
  { path: "/review", icon: RefreshCw, label: "Повторение" },
  { path: "/collections", icon: FolderHeart, label: "Коллекции" },
  { path: "/profile", icon: User, label: "Профиль" },
];

export function MobileBottomNav() {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);

  if (!isMobile) return null;

  const hiddenPaths = ["/", "/auth", "/play/", "/game/"];
  if (hiddenPaths.some(p => location.pathname === p || (p.endsWith("/") && location.pathname.startsWith(p)))) {
    return null;
  }

  const handleSignOut = async () => {
    setMoreOpen(false);
    await signOut();
    navigate("/");
  };

  const go = (path: string) => {
    setMoreOpen(false);
    navigate(path);
  };

  return (
    <motion.nav
      initial={{ y: 100 }}
      animate={{ y: 0 }}
      className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-lg border-t border-border safe-area-bottom"
    >
      <div className="flex items-center justify-around px-2 py-2">
        {navItems.map(({ path, icon: Icon, label }) => {
          const isActive = location.pathname === path ||
            (path === "/courses" && location.pathname.startsWith("/course"));

          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-[52px] ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? "stroke-[2.5]" : ""}`} />
              <span className="text-[10px] font-semibold">{label}</span>
              {isActive && (
                <motion.div
                  layoutId="mobile-nav-indicator"
                  className="absolute -top-0.5 w-8 h-1 bg-primary rounded-full"
                />
              )}
            </button>
          );
        })}

        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger asChild>
            <button
              className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-[52px] text-muted-foreground"
              aria-label="Ещё"
            >
              <MoreHorizontal className="w-5 h-5" />
              <span className="text-[10px] font-semibold">Ещё</span>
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
                <span className="font-medium">На главную</span>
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
    </motion.nav>
  );
}
