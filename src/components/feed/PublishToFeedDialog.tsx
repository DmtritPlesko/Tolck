import { useEffect, useMemo, useState } from "react";
import { Loader2, AlertTriangle, Send, Plus, X, BookOpen } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { feedService, FeedContentType } from "@/services/feedService";
import { useAuth } from "@/hooks/useAuth";
import { getLanguageFlagUrl } from "@/lib/languageFlags";
import { ModulePickerDialog, PickableModule } from "@/components/feed/ModulePickerDialog";
import { difficultyBadgeClass } from "@/components/feed/FeedPostCard";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Omit contentId to start an empty post and pick modules inside the dialog. */
  contentType?: FeedContentType;
  contentId?: string | null;
  defaultTitle?: string;
  defaultDescription?: string | null;
  targetLanguage?: string | null;
  coverImageUrl?: string | null;
  onPublished?: () => void;
}

function highlightBanned(text: string, banned: string[]) {
  if (!banned.length) return text;
  const pattern = new RegExp(`(${banned.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  const parts = text.split(pattern);
  return parts.map((p, i) =>
    banned.some((w) => w.toLowerCase() === p.toLowerCase()) ? (
      <span key={i} className="underline decoration-red-500 decoration-wavy text-red-600 font-semibold">
        {p}
      </span>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

export function PublishToFeedDialog({
  open,
  onOpenChange,
  contentType = "module",
  contentId,
  defaultTitle = "",
  defaultDescription,
  targetLanguage,
  coverImageUrl,
  onPublished,
}: Props) {
  const { user } = useAuth();
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState(defaultDescription || "");
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bannedHits, setBannedHits] = useState<string[]>([]);
  const [vocabHits, setVocabHits] = useState<string[]>([]);
  const [modules, setModules] = useState<PickableModule[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  const isModulePost = contentType === "module";
  const titleTouched = title !== "" && title !== defaultTitle;

  useEffect(() => {
    if (open) {
      setTitle(defaultTitle);
      setDescription(defaultDescription || "");
      setBannedHits([]);
      setVocabHits([]);
      setModules([]);
    }
  }, [open, defaultTitle, defaultDescription]);

  // Load the preset module (when publishing straight from a module card)
  useEffect(() => {
    if (!open || !isModulePost || !contentId) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("modules")
        .select("id, title, cover_image_url, target_language, difficulty")
        .eq("id", contentId)
        .maybeSingle();
      if (cancelled) return;
      const preset: PickableModule = data
        ? (data as PickableModule)
        : {
            id: contentId,
            title: defaultTitle,
            cover_image_url: coverImageUrl ?? null,
            target_language: targetLanguage ?? null,
            difficulty: null,
          };
      setModules([preset]);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, isModulePost, contentId, defaultTitle, coverImageUrl, targetLanguage]);

  const primary = modules[0] || null;

  // Auto-title from the first picked module when composing a fresh post
  useEffect(() => {
    if (!open || contentId || titleTouched) return;
    if (primary && !title) setTitle(primary.title);
  }, [open, contentId, primary, title, titleTouched]);

  const combinedText = useMemo(() => `${title} ${description}`, [title, description]);

  // Live moderation check (debounced)
  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(async () => {
      setChecking(true);
      try {
        const hits = await feedService.checkBannedWords(combinedText);
        setBannedHits(hits);
      } catch {
        // silent
      } finally {
        setChecking(false);
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [combinedText, open]);

  // Scan vocabulary of every attached module
  useEffect(() => {
    if (!open || !isModulePost || modules.length === 0) {
      setVocabHits([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("words")
        .select("word")
        .in("module_id", modules.map((m) => m.id));
      const joined = (data || []).map((w: { word: string }) => w.word).join(" ");
      if (!joined) {
        if (!cancelled) setVocabHits([]);
        return;
      }
      try {
        const hits = await feedService.checkBannedWords(joined);
        if (!cancelled) setVocabHits(hits);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, isModulePost, modules]);

  const hasBlockingIssues = bannedHits.length > 0 || vocabHits.length > 0;
  const noModules = isModulePost && modules.length === 0;

  const handleSubmit = async () => {
    if (!user) return;
    if (!title.trim()) {
      toast.error("Укажите название");
      return;
    }
    if (isModulePost && !primary) {
      toast.error("Добавьте хотя бы один модуль");
      return;
    }
    if (hasBlockingIssues) {
      toast.error("Публикация невозможна: есть запрещённые слова");
      return;
    }
    setSubmitting(true);
    try {
      const hits = await feedService.checkBannedWords(`${title} ${description}`);
      if (hits.length) {
        setBannedHits(hits);
        toast.error("Найдены запрещённые слова");
        return;
      }
      await feedService.publish({
        authorId: user.id,
        contentType,
        contentId: isModulePost ? primary!.id : (contentId as string),
        title: title.trim(),
        description: description.trim(),
        targetLanguage: isModulePost ? primary!.target_language : targetLanguage ?? null,
        coverImageUrl: isModulePost ? primary!.cover_image_url : coverImageUrl ?? null,
        extraModuleIds: isModulePost ? modules.slice(1).map((m) => m.id) : [],
      });
      toast.success(
        modules.length > 1 ? `Опубликовано в Ленте: ${modules.length} модуля` : "Опубликовано в Ленте",
      );
      onOpenChange(false);
      onPublished?.();
    } catch (e: any) {
      toast.error("Не удалось опубликовать", { description: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg w-[calc(100vw-1.5rem)] sm:w-full p-0 gap-0 max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl">
        <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-4 text-left">
          <DialogTitle className="text-lg font-extrabold">Опубликовать в Ленте</DialogTitle>
          <DialogDescription className="text-xs">
            Материал станет доступен другим пользователям. Они смогут добавить его в свои курсы.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-5">
          {isModulePost && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-sm">
                  Модули в публикации
                  {modules.length > 0 && (
                    <span className="ml-1 text-muted-foreground font-medium">({modules.length})</span>
                  )}
                </Label>
                {modules.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-full text-xs text-primary"
                    onClick={() => setPickerOpen(true)}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Ещё модуль
                  </Button>
                )}
              </div>
              {modules.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="w-full rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 px-4 py-6 text-center transition-colors hover:border-primary hover:bg-primary/10"
                >
                  <Plus className="w-6 h-6 mx-auto text-primary" />
                  <p className="mt-1.5 text-sm font-semibold text-foreground">Выбрать модули</p>
                  <p className="text-xs text-muted-foreground">
                    Можно добавить несколько — они выйдут одним постом
                  </p>
                </button>
              ) : (

                <div className="space-y-2">
                  {modules.map((m, i) => {
                    const flag = m.target_language ? getLanguageFlagUrl(m.target_language) : null;
                    return (
                      <div
                        key={m.id}
                        className={cn(
                          "flex items-center gap-3 rounded-2xl border p-2",
                          i === 0 ? "border-primary/50 bg-primary/5" : "border-border",
                        )}
                      >
                        <div className="relative w-11 h-11 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br from-primary/10 to-accent/10">
                          {m.cover_image_url ? (
                            <img src={m.cover_image_url} alt={m.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <BookOpen className="w-5 h-5 text-primary/50" />
                            </div>
                          )}
                          {flag && (
                            <div className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-0.5 shadow">
                              <img src={flag} alt={m.target_language || ""} className="w-3 h-3 rounded-sm" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground truncate">{m.title}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {m.difficulty && (
                              <span className={difficultyBadgeClass(m.difficulty)}>{m.difficulty}</span>
                            )}
                            {i === 0 && (
                              <span className="text-[11px] font-semibold text-primary">основной</span>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          onClick={() => setModules((prev) => prev.filter((x) => x.id !== m.id))}
                          aria-label="Убрать модуль"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div>
            <Label htmlFor="feed-title" className="text-sm">Название</Label>
            <input
              id="feed-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Как назвать публикацию?"
              className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <div className="mt-1 flex items-start justify-between gap-2">
              <p className="text-xs text-muted-foreground break-words min-w-0">
                {title.length > 0 && <>Предпросмотр: {highlightBanned(title, bannedHits)}</>}
              </p>
              <span className="text-[11px] text-muted-foreground shrink-0">{title.length}/120</span>
            </div>
          </div>

          <div>
            <Label htmlFor="feed-desc" className="text-sm">Подпись к посту</Label>
            <Textarea
              id="feed-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={4}
              placeholder='Например: "Этот модуль подойдёт для ребят 8–10 лет, приятного обучения!"'
              className="mt-1.5 rounded-xl resize-none"
            />
            <div className="mt-1 flex items-start justify-between gap-2">
              <p className="text-xs text-muted-foreground break-words min-w-0">
                {description.length > 0 && <>Предпросмотр: {highlightBanned(description, bannedHits)}</>}
              </p>
              <span className="text-[11px] text-muted-foreground shrink-0">{description.length}/1000</span>
            </div>
          </div>

          {(hasBlockingIssues || checking) && (
            <div
              className={`rounded-2xl border p-3 text-sm ${
                hasBlockingIssues
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-border bg-muted/50 text-muted-foreground"
              }`}
            >
              {checking && !hasBlockingIssues ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Проверяем текст…
                </span>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4" />
                    Публикация невозможна
                  </div>
                  {bannedHits.length > 0 && (
                    <p>В названии или описании найдены запрещённые слова: {bannedHits.join(", ")}</p>
                  )}
                  {vocabHits.length > 0 && (
                    <p>В словаре модулей найдены запрещённые слова: {vocabHits.join(", ")}. Удалите их из модуля.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t border-border/60 bg-background px-5 py-3 flex-row justify-end gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button
            className="rounded-full"
            onClick={handleSubmit}
            disabled={submitting || hasBlockingIssues || noModules}
          >
            {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
            Опубликовать
          </Button>
        </DialogFooter>


        <ModulePickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          excludeIds={modules.map((m) => m.id)}
          onConfirm={(picked) =>
            setModules((prev) => [...prev, ...picked.filter((p) => !prev.some((x) => x.id === p.id))])
          }
        />
      </DialogContent>
    </Dialog>
  );
}
