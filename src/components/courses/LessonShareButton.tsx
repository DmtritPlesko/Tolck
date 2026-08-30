import { useState } from "react";
import { Share2, Link2, Check, Loader2, Globe, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface LessonShareButtonProps {
  lessonId: string;
  lessonTitle: string;
  isPublic?: boolean;
  publicToken?: string | null;
  onUpdate?: () => void;
}

function generateToken(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 12; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function LessonShareButton({
  lessonId,
  lessonTitle,
  isPublic = false,
  publicToken = null,
  onUpdate,
}: LessonShareButtonProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [currentIsPublic, setCurrentIsPublic] = useState(isPublic);
  const [currentToken, setCurrentToken] = useState(publicToken);

  // Use published URL for sharing, not preview URL
  const publishedUrl = "https://tolk.lovable.app";
  const shareUrl = currentToken 
    ? `${publishedUrl}/play/${currentToken}`
    : null;

  const togglePublic = async (checked: boolean) => {
    setLoading(true);
    try {
      if (checked) {
        // Enable public access with new token
        const newToken = generateToken();
        const { error } = await supabase
          .from("lessons")
          .update({ 
            is_public: true, 
            public_token: newToken 
          })
          .eq("id", lessonId);

        if (error) throw error;
        
        setCurrentIsPublic(true);
        setCurrentToken(newToken);
        
        toast({
          title: "Публичный доступ включён",
          description: "Теперь вы можете поделиться ссылкой на урок",
        });
      } else {
        // Disable public access
        const { error } = await supabase
          .from("lessons")
          .update({ 
            is_public: false, 
            public_token: null 
          })
          .eq("id", lessonId);

        if (error) throw error;
        
        setCurrentIsPublic(false);
        setCurrentToken(null);
        
        toast({
          title: "Публичный доступ отключён",
          description: "Старая ссылка больше не работает",
        });
      }
      
      onUpdate?.();
    } catch (error) {
      console.error("Error toggling public access:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось изменить настройки доступа",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const regenerateToken = async () => {
    if (!currentIsPublic) return;
    
    setLoading(true);
    try {
      const newToken = generateToken();
      const { error } = await supabase
        .from("lessons")
        .update({ public_token: newToken })
        .eq("id", lessonId);

      if (error) throw error;
      
      setCurrentToken(newToken);
      
      toast({
        title: "Ссылка обновлена",
        description: "Старая ссылка больше не работает",
      });
      
      onUpdate?.();
    } catch (error) {
      console.error("Error regenerating token:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось обновить ссылку",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({
        title: "Ссылка скопирована",
        description: "Теперь её можно отправить ученикам",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Ошибка",
        description: "Не удалось скопировать ссылку",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Share2 className="w-4 h-4 mr-2" />
          Поделиться
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Поделиться уроком</DialogTitle>
          <DialogDescription>
            "{lessonTitle}"
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          {/* Public toggle */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {currentIsPublic ? (
                <Globe className="w-5 h-5 text-primary" />
              ) : (
                <Lock className="w-5 h-5 text-muted-foreground" />
              )}
              <div>
                <Label htmlFor="public-toggle" className="font-medium">
                  Публичный доступ
                </Label>
                <p className="text-sm text-muted-foreground">
                  {currentIsPublic 
                    ? "Любой может пройти урок по ссылке" 
                    : "Только зарегистрированные ученики"}
                </p>
              </div>
            </div>
            <Switch
              id="public-toggle"
              checked={currentIsPublic}
              onCheckedChange={togglePublic}
              disabled={loading}
            />
          </div>

          {/* Share link */}
          {currentIsPublic && shareUrl && (
            <div className="space-y-3">
              <Label>Ссылка для гостей</Label>
              <div className="flex gap-2">
                <Input 
                  value={shareUrl} 
                  readOnly 
                  className="font-mono text-sm"
                />
                <Button 
                  variant="secondary" 
                  size="icon"
                  onClick={copyLink}
                  disabled={loading}
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Link2 className="w-4 h-4" />
                  )}
                </Button>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Прогресс гостей не сохраняется
                </span>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={regenerateToken}
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Создать новую ссылку"
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
