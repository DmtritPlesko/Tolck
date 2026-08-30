import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { 
  Plus, FileText, Link as LinkIcon, Image as ImageIcon, 
  Paperclip, Trash2, Upload, Loader2, Download, ExternalLink,
  Briefcase, Play
} from "lucide-react";

// Extract YouTube video ID from common URL formats
const getYouTubeId = (url: string): string | null => {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = u.pathname.slice(1).split("/")[0];
      return id || null;
    }
    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      if (u.pathname === "/watch") return u.searchParams.get("v");
      const m = u.pathname.match(/^\/(embed|shorts|v|live)\/([^/?#]+)/);
      if (m) return m[2];
    }
  } catch { /* ignore */ }
  return null;
};

// Canonical https://www.youtube.com/watch?v=... URL (more reliably opens than youtu.be)
const toCanonicalYouTube = (id: string) => `https://www.youtube.com/watch?v=${id}`;
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

type MaterialType = "text" | "link" | "file" | "image" | "document";

interface Material {
  id: string;
  module_id: string;
  owner_id: string;
  material_type: MaterialType;
  title: string | null;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  mime_type: string | null;
  file_size: number | null;
  order_index: number;
  created_at: string;
}

interface TeacherMaterialsProps {
  moduleId: string;
}

const typeMeta: Record<MaterialType, { label: string; icon: any; color: string }> = {
  text:     { label: "Текст",     icon: FileText,  color: "bg-blue-100 text-blue-700" },
  link:     { label: "Ссылка",    icon: LinkIcon,  color: "bg-purple-100 text-purple-700" },
  file:     { label: "Файл",      icon: Paperclip, color: "bg-gray-100 text-gray-700" },
  image:    { label: "Фото",      icon: ImageIcon, color: "bg-pink-100 text-pink-700" },
  document: { label: "Документ",  icon: FileText,  color: "bg-amber-100 text-amber-700" },
};

const formatBytes = (n?: number | null) => {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
};

export const TeacherMaterials = ({ moduleId }: TeacherMaterialsProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"text" | "link" | "file">("text");
  const [saving, setSaving] = useState(false);

  // form
  const [title, setTitle] = useState("");
  const [textContent, setTextContent] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("module_materials")
      .select("*")
      .eq("module_id", moduleId)
      .order("order_index", { ascending: true })
      .order("created_at", { ascending: false });
    if (!error && data) setItems(data as Material[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [moduleId]);

  const reset = () => {
    setTitle(""); setTextContent(""); setLinkUrl(""); setFile(null); setTab("text");
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      let payload: any = {
        module_id: moduleId,
        owner_id: user.id,
        title: title.trim() || null,
        order_index: items.length,
      };

      if (tab === "text") {
        if (!textContent.trim()) throw new Error("Введите текст");
        payload.material_type = "text";
        payload.content = textContent.trim();
      } else if (tab === "link") {
        if (!linkUrl.trim()) throw new Error("Введите ссылку");
        payload.material_type = "link";
        payload.content = linkUrl.trim();
      } else {
        if (!file) throw new Error("Выберите файл");
        const ext = file.name.split(".").pop();
        const path = `${user.id}/${moduleId}/materials/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("lesson-materials")
          .upload(path, file, { upsert: false, contentType: file.type });
        if (upErr) throw upErr;
        const { data: urlData } = supabase.storage.from("lesson-materials").getPublicUrl(path);
        const isImage = file.type.startsWith("image/");
        payload.material_type = isImage ? "image" : (file.type.includes("pdf") || file.type.includes("word") || file.type.includes("document") ? "document" : "file");
        payload.file_url = urlData.publicUrl;
        payload.file_name = file.name;
        payload.mime_type = file.type;
        payload.file_size = file.size;
      }

      const { error } = await supabase.from("module_materials").insert(payload);
      if (error) throw error;
      toast({ title: "Материал добавлен" });
      reset();
      setOpen(false);
      load();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: Material) => {
    try {
      if (m.file_url) {
        // Try to remove from storage
        const marker = "/lesson-materials/";
        const idx = m.file_url.indexOf(marker);
        if (idx !== -1) {
          const path = m.file_url.substring(idx + marker.length);
          await supabase.storage.from("lesson-materials").remove([path]);
        }
      }
      const { error } = await supabase.from("module_materials").delete().eq("id", m.id);
      if (error) throw error;
      toast({ title: "Удалено" });
      load();
    } catch (e: any) {
      toast({ title: "Ошибка", description: e.message, variant: "destructive" });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-purple-50 via-violet-50/80 to-fuchsia-50/60 rounded-2xl sm:rounded-3xl p-3 sm:p-6 md:p-8 shadow-xl border border-purple-100/50"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-purple-200/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-fuchsia-500 flex items-center justify-center shadow-lg shrink-0">
            <Briefcase className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-foreground truncate">Материалы для учителя</h2>
            <p className="text-muted-foreground text-xs sm:text-sm hidden sm:block">
              Загружайте файлы, тексты, ссылки и фотографии для подготовки к занятиям
            </p>
          </div>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold shadow-lg">
              <Plus className="w-4 h-4" />
              Добавить
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Новый материал</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Название (опционально)</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Например: Конспект урока 1" />
              </div>
              <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
                <TabsList className="grid grid-cols-3 w-full">
                  <TabsTrigger value="text"><FileText className="w-4 h-4 mr-1" />Текст</TabsTrigger>
                  <TabsTrigger value="link"><LinkIcon className="w-4 h-4 mr-1" />Ссылка</TabsTrigger>
                  <TabsTrigger value="file"><Upload className="w-4 h-4 mr-1" />Файл</TabsTrigger>
                </TabsList>
                <TabsContent value="text" className="space-y-2 mt-3">
                  <Label>Текст / заметка</Label>
                  <Textarea
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder="Вставьте или напишите текст..."
                    rows={8}
                  />
                </TabsContent>
                <TabsContent value="link" className="space-y-2 mt-3">
                  <Label>URL</Label>
                  <Input
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    type="url"
                  />
                </TabsContent>
                <TabsContent value="file" className="space-y-2 mt-3">
                  <Label>Файл, документ или фото</Label>
                  <Input
                    type="file"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    accept="image/*,application/pdf,.doc,.docx,.txt,.ppt,.pptx,.xls,.xlsx"
                  />
                  {file && (
                    <p className="text-xs text-muted-foreground">
                      {file.name} • {formatBytes(file.size)}
                    </p>
                  )}
                </TabsContent>
              </Tabs>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">Отмена</Button>
                <Button onClick={handleSave} disabled={saving} className="flex-1 bg-purple-600 hover:bg-purple-700 text-white">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Сохранить"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>Материалов пока нет</p>
          <p className="text-xs mt-1">Добавьте первый материал — текст, ссылку или файл</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((m) => {
            const meta = typeMeta[m.material_type];
            const Icon = meta.icon;
            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-xl p-4 border border-purple-100 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-2"
              >
                <div className="flex items-start gap-2">
                  <div className={`w-9 h-9 rounded-lg ${meta.color} flex items-center justify-center shrink-0`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">{meta.label}</Badge>
                      {m.file_size && <span className="text-[10px] text-muted-foreground">{formatBytes(m.file_size)}</span>}
                    </div>
                    <h3 className="font-semibold text-sm truncate mt-1">
                      {m.title || m.file_name || (m.material_type === "link" ? m.content : "Без названия")}
                    </h3>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="w-7 h-7 text-destructive shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Удалить материал?</AlertDialogTitle>
                        <AlertDialogDescription>Это действие нельзя отменить.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Отмена</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDelete(m)} className="bg-destructive text-destructive-foreground">
                          Удалить
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>

                {m.material_type === "text" && m.content && (
                  <p className="text-xs text-muted-foreground line-clamp-4 whitespace-pre-wrap bg-muted/40 rounded p-2">
                    {m.content}
                  </p>
                )}
                {m.material_type === "image" && m.file_url && (
                  <a href={m.file_url} target="_blank" rel="noreferrer" className="block">
                    <img src={m.file_url} alt={m.title || ""} className="w-full h-32 object-cover rounded-lg border" />
                  </a>
                )}
                {(m.material_type === "file" || m.material_type === "document") && m.file_url && (
                  <a href={m.file_url} target="_blank" rel="noreferrer">
                    <Button variant="outline" size="sm" className="w-full gap-2">
                      <Download className="w-3.5 h-3.5" />
                      Скачать
                    </Button>
                  </a>
                )}
                {m.material_type === "link" && m.content && (() => {
                  const ytId = getYouTubeId(m.content);
                  const href = ytId ? toCanonicalYouTube(ytId) : m.content;
                  if (ytId) {
                    const thumb = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
                    return (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block group cursor-pointer"
                      >
                        <div className="relative w-full aspect-video rounded-lg overflow-hidden border bg-black">
                          <img
                            src={thumb}
                            alt={m.title || "YouTube"}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform group-hover:scale-105"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`;
                            }}
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/10 transition-colors">
                            <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center shadow-lg">
                              <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                            </div>
                          </div>
                          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white font-medium">
                            YouTube
                          </div>
                        </div>
                        <div className="text-xs text-purple-600 hover:underline truncate flex items-center gap-1 mt-2">
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{href}</span>
                        </div>
                      </a>
                    );
                  }
                  return (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-purple-600 hover:underline truncate flex items-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {m.content}
                    </a>
                  );
                })()}
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};
