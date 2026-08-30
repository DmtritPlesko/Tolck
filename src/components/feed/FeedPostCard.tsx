import { useEffect, useState } from "react";
import {
  Heart,
  Copy,
  MoreVertical,
  Loader2,
  Flag,
  Trash2,
  Pencil,
  BookOpen,
  Gamepad2,
  Layers,
  GraduationCap,
  Users,
  Eye,
  ChevronRight,
  X,
  Check,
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
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { feedService, FeedPost, FeedPostModule, AuthorRole } from "@/services/feedService";
import { getLanguageFlagUrl } from "@/lib/languageFlags";
import { FeedLessonMap } from "@/components/feed/FeedLessonMap";
import { FeedLessonPreviewDialog } from "@/components/feed/FeedLessonPreviewDialog";

import { getTopicByCode } from "@/lib/moduleTopics";
import { getAgeGroup } from "@/lib/ageGroups";


export const TYPE_META: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  module: { label: "Модуль", icon: BookOpen },
  course: { label: "Курс", icon: Layers },
  lesson: { label: "Урок", icon: GraduationCap },
  teacher_game: { label: "Игра", icon: Gamepad2 },
};

export const ROLE_META: Record<Exclude<AuthorRole, null>, { label: string; icon: React.ComponentType<{ className?: string }>; className: string }> = {
  teacher: {
    label: "Учитель",
    icon: GraduationCap,
    className: "bg-amber-100 text-amber-800 border-amber-300",
  },
  parent: {
    label: "Родитель",
    icon: Users,
    className: "bg-pink-100 text-pink-800 border-pink-300",
  },
  student: {
    label: "Ученик",
    icon: BookOpen,
    className: "bg-sky-100 text-sky-800 border-sky-300",
  },
};


export const difficultyBadgeClass = (d: string | null | undefined) =>
  cn(
    "px-2 py-0.5 rounded-md text-[10px] font-bold border-0 shadow-sm",
    (d === "A0" || d === "A1" || d === "A2" || !d) && "bg-green-500 text-white",
    d === "B1" && "bg-yellow-400 text-yellow-950",
    d === "B2" && "bg-orange-500 text-white",
    (d === "C1" || d === "C2") && "bg-red-500 text-white",
  );


export interface CardProps {
  post: FeedPost;
  isOwn?: boolean;
  expanded: boolean;
  onLike?: () => void;
  onReport?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
  onAdd: (moduleId?: string) => void;
  onTogglePreview: () => void;
  /** Hides likes/copies/menu — used in onboarding where only "add" matters. */
  compact?: boolean;
  addLabel?: string;
  added?: boolean;
  addBusy?: boolean;
  /** Hides the footer "add" action (own posts on the dashboard). */
  hideAdd?: boolean;
}


export function FeedPostCard({
  post,
  isOwn,
  expanded,
  onLike,
  onReport,
  onDelete,
  onEdit,
  onAdd,
  onTogglePreview,
  compact = false,
  addLabel = "Добавить себе",
  added = false,
  addBusy = false,
  hideAdd = false,
}: CardProps) {


  const typeMeta = TYPE_META[post.content_type] || TYPE_META.module;
  const TypeIcon = typeMeta.icon;
  const flag = post.target_language ? getLanguageFlagUrl(post.target_language) : null;
  const roleMeta = post.author_role ? ROLE_META[post.author_role] : null;
  const RoleIcon = roleMeta?.icon;
  const isModule = post.content_type === "module";

  const modules: FeedPostModule[] = isModule
    ? post.post_modules && post.post_modules.length > 0
      ? post.post_modules
      : [
          {
            module_id: post.content_id,
            title: post.title,
            cover_image_url: post.cover_image_url,
            target_language: post.target_language,
            difficulty: post.module_difficulty,
            topics: post.module_topics,
            age_group: post.module_age_group,
            word_count: post.module_word_count ?? 0,
            lesson_count: post.module_lesson_count ?? 0,
          },
        ]
    : [];

  const [activeModuleId, setActiveModuleId] = useState<string | null>(modules[0]?.module_id ?? null);
  const activeModule = modules.find((m) => m.module_id === activeModuleId) || modules[0] || null;
  const multi = modules.length > 1;

  const handleTileClick = (moduleId: string) => {
    if (expanded && moduleId === activeModule?.module_id) {
      onTogglePreview();
      return;
    }
    setActiveModuleId(moduleId);
    if (!expanded) onTogglePreview();
  };

  const caption = post.description;


  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-[24px] shadow-[0_6px_20px_rgba(0,0,0,0.1)] p-4 flex flex-col gap-3"
    >
      {/* Author strip */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar className="w-10 h-10 ring-2 ring-white shadow-sm">
            {post.author_avatar_url && <AvatarImage src={post.author_avatar_url} />}
            <AvatarFallback className="text-xs font-semibold">
              {(post.author_name || "?").slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <p className="text-sm font-semibold truncate text-foreground">
                {post.author_name || "Пользователь"}
              </p>
              {roleMeta && RoleIcon && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-bold border",
                    roleMeta.className,
                  )}
                  title={roleMeta.label}
                >
                  <RoleIcon className="w-2.5 h-2.5" />
                  {roleMeta.label}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {new Date(post.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
        {!compact && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isOwn ? (
                <>
                  {onEdit && (
                    <DropdownMenuItem onSelect={onEdit}>
                      <Pencil className="w-4 h-4 mr-2" /> Редактировать
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={onDelete} className="text-destructive">
                    <Trash2 className="w-4 h-4 mr-2" /> Удалить
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onSelect={onReport}>
                  <Flag className="w-4 h-4 mr-2" /> Пожаловаться
                </DropdownMenuItem>
              )}

            </DropdownMenuContent>
          </DropdownMenu>
        )}

      </div>

      {/* Caption */}
      {caption ? (
        <p className="text-[15px] leading-relaxed text-foreground whitespace-pre-wrap break-words">
          {caption}
        </p>
      ) : (
        <p className="text-[15px] leading-relaxed text-foreground font-semibold">{post.title}</p>
      )}

      {/* Attached material */}
      {isModule ? (
        <>
          {multi && (
            <p className="text-[11px] font-bold text-primary uppercase tracking-wide">
              {modules.length} модуля в публикации
            </p>
          )}
          <div
            className={cn(
              "grid gap-3 items-start",
              expanded && !multi
                ? "grid-cols-[minmax(120px,150px)_1fr] sm:grid-cols-[minmax(150px,190px)_1fr]"
                : "grid-cols-1",
            )}
          >
            {multi ? (
              <div className="flex gap-3 overflow-x-auto overscroll-x-contain pb-1 -mx-1 px-1 snap-x">
                {modules.map((m) => (
                  <div key={m.module_id} className="snap-start shrink-0">
                    <ModuleTileEmbed
                      module={m}
                      onClick={() => handleTileClick(m.module_id)}
                      active={expanded && m.module_id === activeModule?.module_id}
                    />
                  </div>
                ))}
              </div>
            ) : (
              activeModule && (
                <ModuleTileEmbed
                  module={activeModule}
                  onClick={() => handleTileClick(activeModule.module_id)}
                  active={expanded}
                />
              )
            )}
            <AnimatePresence initial={false}>
              {expanded && activeModule && (
                <LessonMapPanel
                  key={activeModule.module_id}
                  postId={post.id}
                  moduleId={activeModule.module_id}
                  moduleTitle={multi ? activeModule.title : undefined}
                  onAdd={() => onAdd(activeModule.module_id)}
                  onClose={onTogglePreview}
                />
              )}
            </AnimatePresence>
          </div>
          {activeModule && <ModuleMetaChips module={activeModule} />}
        </>
      ) : (

        <button
          type="button"
          onClick={() => onAdd()}

          className="group flex items-center gap-3 text-left rounded-2xl border border-border/60 bg-muted/40 hover:bg-muted/70 hover:border-primary/40 transition-colors p-2.5"
        >
          <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 ring-1 ring-black/5 bg-gradient-to-br from-primary/10 to-accent/10">
            {post.cover_image_url ? (
              <img src={post.cover_image_url} alt={post.title} className="w-full h-full object-cover" loading="lazy" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <TypeIcon className="w-6 h-6 text-primary/50" />
              </div>
            )}
            {flag && (
              <div className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-0.5 shadow ring-1 ring-black/5">
                <img src={flag} alt={post.target_language || ""} className="w-3.5 h-3.5 rounded-sm" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
              <Badge variant="secondary" className="rounded-full text-[10px] px-2 py-0 h-4">
                <TypeIcon className="w-2.5 h-2.5 mr-1" /> {typeMeta.label}
              </Badge>
            </div>
            <p className="text-sm font-semibold text-foreground truncate">{post.title}</p>
          </div>
          <span className="text-[11px] font-semibold text-primary shrink-0 opacity-0 group-hover:opacity-100 transition-opacity pr-1">
            Добавить →
          </span>
        </button>
      )}


      {/* Footer — engagement */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-3 text-sm">
          {!compact && (
            <>
              <button
                onClick={onLike}
                className={cn(
                  "flex items-center gap-1 rounded-full px-2 py-1 transition-colors",
                  post.liked_by_me ? "text-red-500" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Heart className={cn("w-4 h-4", post.liked_by_me && "fill-current")} />
                <span className="text-xs font-medium">{post.likes_count}</span>
              </button>
              <span className="flex items-center gap-1 text-muted-foreground text-xs">
                <Copy className="w-3.5 h-3.5" />
                {post.copies_count}
              </span>
            </>
          )}
        </div>
        {!hideAdd && (
        <Button
          onClick={() => onAdd(activeModule?.module_id)}
          size="sm"
          variant={compact && !added ? "default" : "ghost"}
          disabled={added || addBusy}
          className={cn(
            "rounded-full h-8 text-xs",
            !(compact && !added) && "text-primary hover:text-primary",
          )}
        >
          {addBusy && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
          {added && <Check className="w-3.5 h-3.5 mr-1.5" />}
          {added ? "Добавлено" : addLabel}
        </Button>
        )}
      </div>

    </motion.article>
  );
}

/**
 * Real, live module characteristics pulled from the module itself.
 * Every chip renders only when the underlying data exists.
 */
function ModuleMetaChips({ module }: { module: FeedPostModule }) {
  const age = getAgeGroup(module.age_group);
  const topics = (module.topics || [])
    .map((code) => getTopicByCode(code))
    .filter(Boolean) as { code: string; label: string; emoji: string }[];
  const visibleTopics = topics.slice(0, 3);
  const restTopics = topics.length - visibleTopics.length;

  const hasAnything =
    !!module.difficulty ||
    !!age ||
    !!module.lesson_count ||
    !!module.word_count ||
    topics.length > 0;

  if (!hasAnything) return null;

  const chip = "inline-flex items-center gap-1 rounded-full bg-muted/70 border border-border/60 px-2.5 py-1 text-[11px] font-medium text-foreground";

  return (
    <div className="flex flex-wrap gap-1.5">
      {module.difficulty && (
        <span className={difficultyBadgeClass(module.difficulty)}>{module.difficulty}</span>
      )}
      {age && (
        <span className={chip}>
          <span>{age.emoji}</span>
          {age.shortLabel}
        </span>
      )}
      {!!module.lesson_count && (
        <span className={chip}>
          <GraduationCap className="w-3 h-3 text-primary" />
          {module.lesson_count} уроков
        </span>
      )}
      {!!module.word_count && (
        <span className={chip}>
          <BookOpen className="w-3 h-3 text-primary" />
          {module.word_count} слов
        </span>
      )}
      {visibleTopics.map((t) => (
        <span key={t.code} className={chip}>
          <span>{t.emoji}</span>
          {t.label}
        </span>
      ))}
      {restTopics > 0 && <span className={chip}>+{restTopics}</span>}
    </div>
  );
}


/**
 * Courses-style rectangular module tile embedded inside a feed post.
 * On hover shows a "Посмотреть" button which toggles the inline preview.
 */
function ModuleTileEmbed({
  module,
  onClick,
  active,
}: {
  module: FeedPostModule;
  onClick: () => void;
  active: boolean;
}) {
  const flag = module.target_language ? getLanguageFlagUrl(module.target_language) : null;
  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative bg-card rounded-[18px] overflow-hidden border border-border/60 shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:shadow-[0_12px_28px_-8px_hsl(var(--primary)/0.35)] hover:ring-2 hover:ring-primary/40 transition-all cursor-pointer w-[150px] sm:w-[190px] max-w-[220px]",
        active && "ring-2 ring-primary shadow-[0_12px_28px_-8px_hsl(var(--primary)/0.5)]",
      )}
    >
      <div className="relative aspect-square overflow-hidden rounded-[14px] mx-1.5 mt-1.5 sm:mx-2 sm:mt-2 ring-2 ring-white bg-gradient-to-br from-primary/10 to-accent/10 shadow-sm">
        {module.cover_image_url ? (
          <img
            src={module.cover_image_url}
            alt={module.title}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-8 h-8 text-primary/40" />
          </div>
        )}
        {flag && (
          <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 bg-white rounded-full p-0.5 shadow ring-1 ring-black/5">
            <img src={flag} alt={module.target_language || ""} className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-sm" />
          </div>
        )}
        {/* Hover overlay with "Посмотреть" button */}
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[1px] transition-opacity pointer-events-none",
            active ? "opacity-0" : "opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto",
          )}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary shadow-lg">
            <Eye className="w-3.5 h-3.5" />
            Посмотреть
          </span>
        </div>

      </div>
      <div className="p-2 sm:p-3 pb-7 sm:pb-8 relative">
        <h4 className="font-semibold text-card-foreground text-sm sm:text-base mb-1.5 sm:mb-2 line-clamp-2">
          {module.title}
        </h4>
        <div className="absolute bottom-1.5 sm:bottom-2 left-2.5 sm:left-3 right-2.5 sm:right-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            {!!module.word_count && <span>{module.word_count} слов</span>}
            {!!module.word_count && !!module.lesson_count && (
              <span className="text-muted-foreground/40">·</span>
            )}
            {!!module.lesson_count && <span>{module.lesson_count} уроков</span>}
          </div>
          {module.difficulty && (
            <span className={difficultyBadgeClass(module.difficulty)}>{module.difficulty}</span>
          )}
        </div>
      </div>
    </div>
  );
}



interface PreviewLesson {
  id: string;
  title: string;
  description: string | null;
  order_index: number;
  word_count: number;
}

function LessonMapPanel({
  postId,
  moduleId,
  moduleTitle,
  onAdd,
  onClose,
}: {
  postId: string;
  moduleId?: string;
  moduleTitle?: string;
  onAdd: () => void;
  onClose: () => void;
}) {
  const isMobile = useIsMobile();
  const [loading, setLoading] = useState(true);
  const [lessons, setLessons] = useState<PreviewLesson[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [previewLesson, setPreviewLesson] = useState<PreviewLesson | null>(null);



  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await feedService.getModulePreview(postId, moduleId ?? null);
        if (cancelled) return;
        setLessons((data?.lessons || []) as PreviewLesson[]);
      } catch (e) {
        if (cancelled) return;
        const err = e as Error;
        setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [postId, moduleId]);


  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 8 }}
      transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="min-w-0"
    >
      <div className="rounded-2xl border border-border/60 bg-muted/30 p-3">
        <div className="flex items-center justify-between mb-2 gap-2">
          <h5 className="text-sm font-semibold text-foreground flex items-center gap-1.5 min-w-0">
            <Layers className="w-4 h-4 text-primary shrink-0" />
            <span className="truncate">
              {moduleTitle ? `Карта уроков · ${moduleTitle}` : "Карта уроков"}
            </span>
            <span className="text-[10px] font-medium text-muted-foreground ml-1 hidden sm:inline">
              (нажми на урок, чтобы посмотреть)
            </span>

          </h5>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground text-xs">
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
            Загружаем уроки…
          </div>
        ) : error ? (
          <p className="text-xs text-destructive py-2">Не удалось загрузить: {error}</p>
        ) : lessons.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">
            В модуле пока нет уроков.
          </p>
        ) : (
          <div className="max-h-[360px] sm:max-h-[520px] overflow-y-auto overflow-x-hidden overscroll-contain scroll-smooth py-2 -mx-1 px-1">
            <FeedLessonMap
              lessons={lessons}
              compact={isMobile}
              onSelectLesson={(l) =>
                setPreviewLesson(lessons.find((x) => x.id === l.id) || null)
              }
            />
          </div>
        )}

        <FeedLessonPreviewDialog
          postId={postId}
          lessonId={previewLesson?.id ?? null}
          lessonTitle={previewLesson?.title}
          onClose={() => setPreviewLesson(null)}
        />




        <div className="mt-3 flex justify-end">
          <Button size="sm" onClick={onAdd} className="rounded-full gap-1.5">
            Добавить себе
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}


