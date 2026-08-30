import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { feedService, FeedPost } from "@/services/feedService";
import { ModuleTopicsPicker } from "@/components/courses/ModuleTopicsPicker";
import { WorkFormatPicker } from "@/components/courses/WorkFormatPicker";
import { AGE_GROUPS, normalizeAgeGroupCode } from "@/lib/ageGroups";

const DIFFICULTIES = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  post: FeedPost | null;
  onSaved: (patch: Partial<FeedPost>) => void;
}

export function EditFeedPostDialog({ open, onOpenChange, post, onSaved }: Props) {
  const isModulePost = post?.content_type === "module";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  // module characteristics
  const [difficulty, setDifficulty] = useState("A1");
  const [ageGroup, setAgeGroup] = useState<string>("none");
  const [topics, setTopics] = useState<string[]>([]);
  const [workFormat, setWorkFormat] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !post) return;
    setTitle(post.title);
    setDescription(post.description || "");
  }, [open, post]);

  useEffect(() => {
    if (!open || !post || !isModulePost) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("modules")
        .select("difficulty, age_group, topics, work_format")
        .eq("id", post.content_id)
        .single();
      if (cancelled) return;
      if (error) {
        toast.error("Не удалось загрузить модуль", { description: error.message });
        return;
      }
      setDifficulty(data.difficulty || "A1");
      setAgeGroup(normalizeAgeGroupCode(data.age_group) || "none");
      setTopics(data.topics || []);
      setWorkFormat(data.work_format || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, post, isModulePost]);

  const handleSave = async () => {
    if (!post) return;
    if (!title.trim()) {
      toast.error("Укажите название");
      return;
    }
    setSaving(true);
    try {
      const hits = await feedService.checkBannedWords(`${title} ${description}`);
      if (hits.length) {
        toast.error("Найдены запрещённые слова", { description: hits.join(", ") });
        return;
      }

      if (isModulePost) {
        await feedService.updateModuleAttributes(post.content_id, {
          difficulty,
          ageGroup: ageGroup === "none" ? null : ageGroup,
          topics,
          workFormat,
        });
      }

      const patch = await feedService.update(post.id, {
        title: title.trim(),
        description: description.trim() || null,
      });

      toast.success("Публикация обновлена");
      onSaved({
        ...patch,
        module_difficulty: isModulePost ? difficulty : post.module_difficulty,
        module_age_group: isModulePost ? (ageGroup === "none" ? null : ageGroup) : post.module_age_group,
        module_topics: isModulePost ? topics : post.module_topics,
      });
      onOpenChange(false);
    } catch (e) {
      const err = e as Error;
      toast.error("Не удалось сохранить", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92dvh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Редактировать публикацию</DialogTitle>
          <DialogDescription>
            Измените подпись и характеристики прикреплённого модуля.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-5 pr-1">
          <div>
            <Label htmlFor="edit-post-title">Название</Label>
            <input
              id="edit-post-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <Label htmlFor="edit-post-desc">Подпись к посту</Label>
            <Textarea
              id="edit-post-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={4}
              className="mt-1"
            />
          </div>

          {isModulePost && (
            <>
              <div>
                <Label htmlFor="edit-post-difficulty">Уровень сложности</Label>
                <Select value={difficulty} onValueChange={setDifficulty}>
                  <SelectTrigger id="edit-post-difficulty" className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIFFICULTIES.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="edit-post-age">Возрастная группа</Label>
                <Select value={ageGroup} onValueChange={setAgeGroup}>
                  <SelectTrigger id="edit-post-age" className="mt-1">
                    <SelectValue placeholder="Не указана" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Не указана</SelectItem>
                    {AGE_GROUPS.map((a) => (
                      <SelectItem key={a.code} value={a.code}>
                        {a.emoji} {a.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <WorkFormatPicker value={workFormat} onChange={setWorkFormat} />
              <ModuleTopicsPicker value={topics} onChange={setTopics} />
            </>
          )}
        </div>

        <DialogFooter className="sticky bottom-0 bg-background pt-3">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Отмена
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
