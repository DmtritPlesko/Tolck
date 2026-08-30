import { useEffect, useState } from "react";
import { Loader2, FolderPlus, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { feedService, FeedPost } from "@/services/feedService";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import {
  getCanonicalLanguageCode,
  getLanguageCodeAliases,
  getLanguageDisplayName,
} from "@/lib/languageNames";
import { getPlatformLanguage } from "@/lib/platformLanguage";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  post: FeedPost | null;
  /** Which module of the post to copy (posts may hold several). */
  moduleId?: string | null;
  onCopied?: () => void;
}

export function AddFromFeedDialog({ open, onOpenChange, post, moduleId, onCopied }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<{ id: string; name: string }[]>([]);
  const [modules, setModules] = useState<{ id: string; title: string }[]>([]);
  const [selected, setSelected] = useState<string>("__new__");
  const [busy, setBusy] = useState(false);

  const pickedModule = moduleId
    ? post?.post_modules?.find((m) => m.module_id === moduleId) || null
    : null;
  const moduleLanguage = pickedModule?.target_language ?? post?.target_language ?? null;
  const moduleDifficulty = pickedModule?.difficulty ?? post?.module_difficulty ?? null;
  const moduleTitle = pickedModule?.title ?? post?.title ?? "";

  const postLang = getCanonicalLanguageCode(moduleLanguage);
  const langName = moduleLanguage
    ? getLanguageDisplayName(moduleLanguage, getPlatformLanguage())
    : "";
  const newCourseName = [langName, moduleDifficulty].filter(Boolean).join(" ") || "Новый курс";


  useEffect(() => {
    if (!open || !user || !post) return;
    setSelected("__new__");
    if (post.content_type === "module" || post.content_type === "course") {
      supabase
        .from("courses")
        .select("id, name, language_profile_id, language_profiles(language_code), modules(target_language)")
        .eq("owner_id", user.id)
        .order("order_index", { ascending: true })
        .then(({ data }) => {
          const target = getCanonicalLanguageCode(moduleLanguage);
          const matching = (data || []).filter((c: any) => {
            if (!target) return true;
            const profileCode = getCanonicalLanguageCode(c.language_profiles?.language_code);
            if (profileCode) return profileCode === target;
            return (c.modules || []).some(
              (m: any) => getCanonicalLanguageCode(m.target_language) === target
            );
          });
          setCourses(matching.map((c: any) => ({ id: c.id, name: c.name })));
          if (matching.length > 0) setSelected(matching[0].id);
        });
    } else if (post.content_type === "teacher_game") {
      supabase
        .from("modules")
        .select("id, title")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false })
        .then(({ data }) => setModules(data || []));
    }
  }, [open, user, post, moduleLanguage]);

  if (!post) return null;

  const isModule = post.content_type === "module";
  const isGame = post.content_type === "teacher_game";
  const supported = isModule || isGame;

  const createCourseForLanguage = async (): Promise<string> => {
    if (!user) throw new Error("Not authenticated");
    let profileId: string | null = null;
    if (postLang) {
      const aliases = getLanguageCodeAliases(moduleLanguage);
      const { data: profiles } = await supabase
        .from("language_profiles")
        .select("id, is_confirmed")
        .in("language_code", aliases.length ? aliases : [postLang])
        .order("is_confirmed", { ascending: false })
        .limit(1);
      profileId = profiles?.[0]?.id ?? null;
    }

    const { data: last } = await supabase
      .from("courses")
      .select("order_index")
      .eq("owner_id", user.id)
      .order("order_index", { ascending: false })
      .limit(1);

    const { data, error } = await supabase
      .from("courses")
      .insert({
        owner_id: user.id,
        name: newCourseName,
        description: "Из ленты",
        cover_color: "#6366f1",
        language_profile_id: profileId,
        order_index: (last?.[0]?.order_index ?? -1) + 1,
      })
      .select("id")
      .single();
    if (error) throw error;
    return data.id as string;
  };

  const handleAdd = async () => {
    if (!supported) {
      toast.error("Этот тип пока не поддерживается");
      return;
    }
    setBusy(true);
    try {
      if (isModule) {
        const target = selected === "__new__" ? await createCourseForLanguage() : selected;
        const newId = await feedService.copyModule(post.id, target, moduleId ?? null);
        toast.success("Модуль добавлен в ваши курсы");
        onOpenChange(false);
        onCopied?.();
        navigate(`/course/${newId}`);
      } else if (isGame) {
        const target = selected === "__new__" ? null : selected;
        await feedService.copyTeacherGame(post.id, target);
        toast.success("Игра добавлена");
        onOpenChange(false);
        onCopied?.();
      }
    } catch (e: any) {
      toast.error("Не удалось скопировать", { description: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Добавить себе</DialogTitle>
          <DialogDescription>
            «{moduleTitle}»
            {isModule && langName ? ` — язык: ${langName}` : ""}
          </DialogDescription>
        </DialogHeader>

        {!supported ? (
          <div className="text-sm text-muted-foreground py-4">
            Копирование материалов этого типа скоро будет доступно.
          </div>
        ) : isModule ? (
          courses.length === 0 ? (
            <div className="text-sm text-muted-foreground py-2">
              У вас пока нет курса по этому языку — создадим папку «{newCourseName}»
              автоматически.
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium">В какую папку добавить</label>
              <Select value={selected} onValueChange={setSelected}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="flex items-center gap-2">
                        <FolderPlus className="w-4 h-4" /> {c.name}
                      </span>
                    </SelectItem>
                  ))}
                  <SelectItem value="__new__">
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4" /> Новая папка «{newCourseName}»
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )
        ) : (
          <div className="space-y-2">
            <label className="text-sm font-medium">Прикрепить игру к модулю</label>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__new__">Без привязки</SelectItem>
                {modules.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}


        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Отмена</Button>
          <Button onClick={handleAdd} disabled={busy || !supported}>
            {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Добавить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
