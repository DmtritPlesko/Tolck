import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Heart,
  Copy,
  MoreVertical,
  Loader2,
  Flag,
  Trash2,
  BookOpen,
  Gamepad2,
  Layers,
  GraduationCap,
  Users,
  Eye,
  ChevronRight,
  X,
  Plus,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { SEO } from "@/components/SEO";
import { supabase } from "@/integrations/supabase/client";
import { feedService, FeedPost, AuthorRole } from "@/services/feedService";
import { useAuth } from "@/hooks/useAuth";
import { getLanguageFlagUrl } from "@/lib/languageFlags";
import { AddFromFeedDialog } from "@/components/feed/AddFromFeedDialog";
import { FeedPostCard } from "@/components/feed/FeedPostCard";
import { PublishToFeedDialog } from "@/components/feed/PublishToFeedDialog";
import { FeedLessonMap } from "@/components/feed/FeedLessonMap";
import { getTopicByCode } from "@/lib/moduleTopics";
import { getAgeGroup } from "@/lib/ageGroups";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";

const floatingLetters = [
  { text: "Ә", position: "top-[12%] left-[6%]", size: "2rem", floatY: -12, duration: 5 },
  { text: "Ө", position: "top-[28%] right-[8%]", size: "1.8rem", floatY: 10, duration: 6 },
  { text: "Ү", position: "bottom-[22%] left-[4%]", size: "1.5rem", floatY: -8, duration: 7 },
  { text: "Ң", position: "bottom-[38%] right-[6%]", size: "1.6rem", floatY: 12, duration: 5.5 },
  { text: "Җ", position: "top-[55%] left-[9%]", size: "1.4rem", floatY: 9, duration: 6.5 },
];

export default function Feed() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [myLanguages, setMyLanguages] = useState<string[]>([]);
  const [langFilter, setLangFilter] = useState<string>("mine");
  const [addOpen, setAddOpen] = useState(false);
  const [activePost, setActivePost] = useState<FeedPost | null>(null);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeedPost | null>(null);

  const [myLangsLoaded, setMyLangsLoaded] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [modulesRes, coursesRes] = await Promise.all([
        supabase.from("modules").select("target_language").eq("owner_id", user.id),
        supabase
          .from("courses")
          .select("language_profile_id, language_profiles:language_profile_id(language_code)")
          .eq("owner_id", user.id),
      ]);
      const modLangs = (modulesRes.data || [])
        .map((m: { target_language: string | null }) => m.target_language)
        .filter(Boolean) as string[];
      const courseLangs = (coursesRes.data || [])
        .map((c: { language_profiles: { language_code: string } | null }) => c.language_profiles?.language_code)
        .filter(Boolean) as string[];
      setMyLanguages(Array.from(new Set([...modLangs, ...courseLangs])));
      setMyLangsLoaded(true);
    })();
  }, [user]);

  const load = useCallback(async () => {
    if (langFilter === "mine" && !myLangsLoaded) return;
    setLoading(true);
    try {
      let langs: string[] | undefined;
      if (langFilter === "mine") {
        if (!myLanguages.length) {
          setPosts([]);
          return;
        }
        langs = myLanguages;
      } else if (langFilter !== "all") {
        langs = [langFilter];
      }
      const data = await feedService.list(langs);
      setPosts(data);
    } catch (e) {
      const err = e as Error;
      toast.error("Не удалось загрузить ленту", { description: err.message });
    } finally {
      setLoading(false);
    }
  }, [langFilter, myLanguages, myLangsLoaded]);

  useEffect(() => { void load(); }, [load]);

  const allLangs = useMemo(() => {
    return Array.from(new Set([...myLanguages, ...posts.map((p) => p.target_language).filter(Boolean) as string[]]));
  }, [myLanguages, posts]);

  const handleLike = async (post: FeedPost) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, liked_by_me: !p.liked_by_me, likes_count: p.likes_count + (p.liked_by_me ? -1 : 1) }
          : p,
      ),
    );
    try {
      await feedService.toggleLike(post.id);
    } catch (e) {
      const err = e as Error;
      toast.error("Не удалось", { description: err.message });
      load();
    }
  };

  const handleReport = async (post: FeedPost) => {
    if (!user) return;
    const reason = prompt("Причина жалобы?");
    if (!reason) return;
    try {
      await feedService.report(post.id, user.id, reason);
      toast.success("Жалоба отправлена модератору");
    } catch (e) {
      const err = e as Error;
      toast.error("Не удалось", { description: err.message });
    }
  };

  const handleDelete = (post: FeedPost) => {
    setDeleteTarget(post);
  };

  const confirmDelete = async () => {
    const post = deleteTarget;
    setDeleteTarget(null);
    if (!post) return;
    try {
      await feedService.delete(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      toast.success("Удалено");
    } catch (e) {
      const err = e as Error;
      toast.error("Не удалось удалить", { description: err.message });
    }
  };

  const openAdd = (post: FeedPost, moduleId?: string) => {
    setActivePost(post);
    setActiveModuleId(moduleId ?? null);
    setAddOpen(true);
  };

  const togglePreview = (post: FeedPost) => {
    setExpandedPostId((prev) => (prev === post.id ? null : post.id));
  };

  return (
    <div className="min-h-screen bg-primary overflow-hidden relative pb-24">
      <SEO title="Лента — Толкъ" description="Публикации от сообщества: модули, уроки и игры" path="/feed" noindex />

      {/* Floating letters background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {floatingLetters.map((item, index) => (
          <motion.div
            key={index}
            animate={{ opacity: [0.15, 0.3, 0.15], y: [0, item.floatY, 0] }}
            transition={{ duration: item.duration, repeat: Infinity }}
            className={`absolute ${item.position} text-white font-bold select-none`}
            style={{ fontSize: item.size }}
          >
            {item.text}
          </motion.div>
        ))}
      </div>

      {/* Header — matches Courses */}
      <header className="sticky top-0 z-50 bg-primary/90 backdrop-blur-lg border-b border-white/20 px-4 sm:px-6 py-3 sm:py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <img
            src={tolkLogo.url}
            alt="ТОЛКЪ логотип"
            className="h-[51px] w-[51px] sm:h-[63px] sm:w-[63px] object-contain shrink-0"
          />
          <span className="text-2xl sm:text-3xl font-normal text-white font-some-time-later tracking-[0.05em]">
            ТОЛКЪ
          </span>
          <div className="flex-1" />
          <Select value={langFilter} onValueChange={setLangFilter}>
            <SelectTrigger className="w-[150px] sm:w-[200px] rounded-full bg-white/95 border-0 shadow-lg">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mine">Мои языки</SelectItem>
              <SelectItem value="all">Все языки</SelectItem>
              {allLangs.map((l) => (
                <SelectItem key={l} value={l}>
                  <span className="flex items-center gap-2">
                    {getLanguageFlagUrl(l) && (
                      <img src={getLanguageFlagUrl(l)!} alt={l} className="w-4 h-4 rounded-sm" />
                    )}
                    {l.toUpperCase()}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </header>

      <div className="relative max-w-2xl mx-auto px-4 pt-6">
        {/* Compose a new post (one or several modules) — left of the published modules */}
        <div className="mb-4 flex items-center gap-3 lg:absolute lg:left-[-5.5rem] lg:top-6 lg:mb-0 lg:flex-col lg:items-center lg:gap-2">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => setComposeOpen(true)}
            aria-label="Опубликовать модули в ленте"
            className="h-14 w-14 shrink-0 rounded-full bg-white text-primary shadow-[0_10px_30px_-6px_rgba(0,0,0,0.45)] flex items-center justify-center hover:scale-105 transition-transform"
          >
            <Plus className="w-7 h-7" />
          </motion.button>
          <span className="text-sm font-bold text-primary-foreground lg:text-[11px] lg:text-center lg:leading-tight">
            Опубликовать
          </span>
        </div>
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary-foreground" />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-20 text-primary-foreground/80 bg-white/10 rounded-3xl backdrop-blur-sm">
            Пока пусто. Опубликуйте свой первый модуль из вкладки «Курсы».
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {posts.map((post) => (
              <FeedPostCard
                key={post.id}
                post={post}
                isOwn={user?.id === post.author_id}
                expanded={expandedPostId === post.id}
                onLike={() => handleLike(post)}
                onReport={() => handleReport(post)}
                onDelete={() => handleDelete(post)}
                onAdd={(moduleId) => openAdd(post, moduleId)}
                onTogglePreview={() => togglePreview(post)}
              />
            ))}
          </div>
        )}
      </div>

      <PublishToFeedDialog open={composeOpen} onOpenChange={setComposeOpen} onPublished={load} />

      <AddFromFeedDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        post={activePost}
        moduleId={activeModuleId}
        onCopied={load}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить публикацию из ленты?</AlertDialogTitle>
            <AlertDialogDescription>
              Это действие необратимо. «{deleteTarget?.title}» перестанет отображаться в ленте, а связанные лайки и копии будут удалены. Сам модуль в ваших курсах останется.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
