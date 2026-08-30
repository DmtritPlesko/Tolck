import { useState } from "react";
import { Share2, Copy, Check, RefreshCw, Loader2, Rocket, Grid3X3, Plane, Hash, Puzzle, Soup } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface GameShareButtonProps {
  lessonId: string;
  lessonTitle: string;
  gameType: "blaster" | "match_pairs" | "plane" | "tictactoe" | "puzzle" | "soup";
  existingToken?: string | null;
  isActive?: boolean;
  onUpdate?: () => void;
}

const gameIcons = {
  blaster: Rocket,
  match_pairs: Grid3X3,
  plane: Plane,
  tictactoe: Hash,
  puzzle: Puzzle,
  soup: Soup,
};

const gameLabels = {
  blaster: "Бластер",
  match_pairs: "Найди пару",
  plane: "Самолётик",
  tictactoe: "Крестики-нолики",
  puzzle: "Пазл",
  soup: "Суп-переводчик",
};

function generateToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(9)))
    .map(b => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 12);
}

export function GameShareButton({
  lessonId,
  lessonTitle,
  gameType,
  existingToken = null,
  isActive = false,
  onUpdate,
}: GameShareButtonProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [currentIsActive, setCurrentIsActive] = useState(isActive);
  const [currentToken, setCurrentToken] = useState(existingToken);

  const publishedUrl = "https://tolk.lovable.app";
  const shareUrl = currentToken 
    ? `${publishedUrl}/game/${currentToken}`
    : null;

  const GameIcon = gameIcons[gameType];
  const gameLabel = gameLabels[gameType];

  const toggleActive = async (checked: boolean) => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      if (checked) {
        // Create or activate shared game
        const token = currentToken || generateToken();
        
        if (currentToken) {
          // Update existing
          const { error } = await supabase
            .from("shared_games")
            .update({ is_active: true })
            .eq("public_token", currentToken);
          
          if (error) throw error;
        } else {
          // Create new
          const { error } = await supabase
            .from("shared_games")
            .insert({
              lesson_id: lessonId,
              game_type: gameType,
              public_token: token,
              created_by: user.id,
              is_active: true,
            });
          
          if (error) throw error;
          setCurrentToken(token);
        }
        
        setCurrentIsActive(true);
        toast({
          title: "Игра доступна по ссылке",
          description: "Теперь гости могут играть без регистрации",
        });
      } else {
        // Deactivate
        if (currentToken) {
          const { error } = await supabase
            .from("shared_games")
            .update({ is_active: false })
            .eq("public_token", currentToken);
          
          if (error) throw error;
        }
        
        setCurrentIsActive(false);
        toast({
          title: "Доступ закрыт",
          description: "Ссылка больше не работает",
        });
      }
      
      onUpdate?.();
    } catch (error) {
      console.error("Error toggling game share:", error);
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
    if (!currentIsActive) return;
    
    setLoading(true);
    try {
      const newToken = generateToken();
      
      const { error } = await supabase
        .from("shared_games")
        .update({ public_token: newToken })
        .eq("public_token", currentToken);
      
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
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: "Ссылка скопирована",
        description: "Отправьте её ученикам",
      });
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
        <Button
          variant={currentIsActive ? "default" : "outline"}
          size="sm"
          className="gap-1.5 h-8"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="text-xs">{currentIsActive ? "Поделено" : "Поделиться"}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GameIcon className="w-5 h-5" />
            Поделиться игрой: {gameLabel}
          </DialogTitle>
          <DialogDescription>
            {lessonTitle}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Toggle public access */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="game-public">Гостевой доступ</Label>
              <p className="text-sm text-muted-foreground">
                Разрешить играть без регистрации
              </p>
            </div>
            <Switch
              id="game-public"
              checked={currentIsActive}
              onCheckedChange={toggleActive}
              disabled={loading}
            />
          </div>

          {/* Share link */}
          {currentIsActive && shareUrl && (
            <div className="space-y-3">
              <Label>Ссылка для гостей</Label>
              <div className="flex gap-2">
                <Input
                  value={shareUrl}
                  readOnly
                  className="font-mono text-sm"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={copyLink}
                  disabled={loading}
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={regenerateToken}
                disabled={loading}
                className="w-full"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-2" />
                )}
                Сгенерировать новую ссылку
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
