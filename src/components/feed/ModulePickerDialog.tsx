import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Check, BookOpen } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getLanguageFlagUrl } from "@/lib/languageFlags";
import { difficultyBadgeClass } from "@/components/feed/FeedPostCard";

export interface PickableModule {
  id: string;
  title: string;
  cover_image_url: string | null;
  target_language: string | null;
  difficulty: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Module ids already attached — shown as disabled. */
  excludeIds: string[];
  onConfirm: (modules: PickableModule[]) => void;
  title?: string;
}

export function ModulePickerDialog({ open, onOpenChange, excludeIds, onConfirm, title = "Добавить ещё модуль" }: Props) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [modules, setModules] = useState<PickableModule[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !user) return;
    setSelected([]);
    setQuery("");
    setLoading(true);
    supabase
      .from("modules")
      .select("id, title, cover_image_url, target_language, difficulty")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setModules((data || []) as PickableModule[]);
        setLoading(false);
      });
  }, [open, user]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return modules.filter((m) => !q || m.title.toLowerCase().includes(q));
  }, [modules, query]);

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const confirm = () => {
    onConfirm(modules.filter((m) => selected.includes(m.id)));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg w-[calc(100vw-1.5rem)] sm:w-full p-0 gap-0 max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl">
        <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-4 text-left">
          <DialogTitle className="text-lg font-extrabold">{title}</DialogTitle>
          <DialogDescription className="text-xs">
            Выберите модули, которые войдут в одну публикацию.
          </DialogDescription>
        </DialogHeader>

        <div className="relative shrink-0 px-5 pt-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по названию"
            className="pl-9 rounded-xl"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-2">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Модули не найдены.</p>
          ) : (
            filtered.map((m) => {
              const disabled = excludeIds.includes(m.id);
              const active = selected.includes(m.id);
              const flag = m.target_language ? getLanguageFlagUrl(m.target_language) : null;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(m.id)}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-2xl border-2 p-2 text-left transition-all",
                    disabled && "opacity-50 cursor-not-allowed border-border",
                    !disabled && active && "border-primary bg-primary/5",
                    !disabled && !active && "border-border hover:border-primary/40",
                  )}
                >
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br from-primary/10 to-accent/10">
                    {m.cover_image_url ? (
                      <img src={m.cover_image_url} alt={m.title} className="w-full h-full object-cover" loading="lazy" />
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
                      {m.difficulty && <span className={difficultyBadgeClass(m.difficulty)}>{m.difficulty}</span>}
                      {disabled && <span className="text-[11px] text-muted-foreground">уже в публикации</span>}
                    </div>
                  </div>
                  {active && <Check className="w-4 h-4 text-primary shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <DialogFooter className="shrink-0 border-t border-border/60 bg-background px-5 py-3 flex-row justify-end gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button className="rounded-full" onClick={confirm} disabled={selected.length === 0}>
            Добавить{selected.length ? ` (${selected.length})` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
