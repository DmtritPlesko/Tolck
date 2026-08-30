import { useState } from "react";
import { Share2, Copy, Check, RefreshCw, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { teacherGamesService, type TeacherGame } from "@/services/teacherGamesService";

interface Props {
  game: TeacherGame;
  onUpdate: () => void;
  triggerClassName?: string;
  triggerVariant?: "default" | "outline" | "ghost" | "link";
  showLabel?: boolean;
  iconOnly?: boolean;
}

export function TeacherGameShareButton({
  game,
  onUpdate,
  triggerClassName,
  triggerVariant = "outline",
  showLabel = true,
  iconOnly = false,
}: Props) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isPublic, setIsPublic] = useState(game.is_public);
  const [token, setToken] = useState(game.public_token);

  const publishedUrl = "https://tolk.lovable.app";
  const shareUrl = token ? `${publishedUrl}/game/${token}` : null;

  const toggle = async (checked: boolean) => {
    setLoading(true);
    try {
      const t = await teacherGamesService.setPublic(game.id, checked);
      setIsPublic(checked);
      setToken(t);
      onUpdate();
    } catch (err) {
      console.error(err);
      toast({ title: "Не удалось изменить доступ", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const regenerate = async () => {
    setLoading(true);
    try {
      const t = await teacherGamesService.regenerateToken(game.id);
      setToken(t);
      toast({ title: "Новая ссылка сгенерирована" });
      onUpdate();
    } catch (err) {
      console.error(err);
      toast({ title: "Ошибка", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant={triggerVariant}
          className={triggerClassName || "gap-1.5 h-8"}
        >
          <Share2 className="w-3.5 h-3.5" />
          {showLabel && !iconOnly && (
            <span className="text-xs">{isPublic ? "Поделено" : "Поделиться"}</span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Поделиться игрой</DialogTitle>
          <DialogDescription>{game.title}</DialogDescription>
        </DialogHeader>
        <div className="space-y-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Гостевой доступ</Label>
              <p className="text-sm text-muted-foreground">Играть без регистрации</p>
            </div>
            <Switch checked={isPublic} onCheckedChange={toggle} disabled={loading} />
          </div>

          {isPublic && shareUrl && (
            <div className="space-y-3">
              <Label>Ссылка для гостей</Label>
              <div className="flex gap-2">
                <Input value={shareUrl} readOnly className="font-mono text-sm" />
                <Button variant="outline" size="icon" onClick={copyLink}>
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <Button variant="ghost" size="sm" onClick={regenerate} disabled={loading} className="w-full">
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                Сгенерировать новую ссылку
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
