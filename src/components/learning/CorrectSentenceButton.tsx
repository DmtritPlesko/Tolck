import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Wand2, Loader2, AlertCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { submitCorrection } from "@/services/learnedRulesService";

interface CorrectSentenceButtonProps {
  /** Original AI-generated text the user wants to correct */
  originalText: string;
  /** Language profile this correction trains (optional — the backend resolves
   * it from the module/lesson when absent) */
  languageProfileId?: string | null;
  /** Fallback language label used to resolve/create the profile server-side */
  targetLanguage?: string | null;
  /** Optional context for analytics / dialect targeting */
  courseId?: string | null;
  moduleId?: string | null;
  lessonId?: string | null;
  exerciseType?: string | null;
  /** Render style — icon: ghost wand, button: full label, hint: small ! with tooltip for editors */
  variant?: "icon" | "button" | "hint";
  className?: string;
  /** Optional callback after a successful correction */
  onSubmitted?: (ruleSummary: string) => void;
}

/**
 * "Исправить" — opens a modal letting the learner rewrite an
 * AI-generated sentence and add a comment. Sends it to the backend
 * which extracts a grammar rule and feeds future generations.
 */
export function CorrectSentenceButton({
  originalText,
  languageProfileId = null,
  targetLanguage = null,
  courseId = null,
  moduleId = null,
  lessonId = null,
  exerciseType = null,
  variant = "icon",
  className,
  onSubmitted,
}: CorrectSentenceButtonProps) {
  const [open, setOpen] = useState(false);
  const [corrected, setCorrected] = useState(originalText);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (corrected.trim() === originalText.trim()) {
      toast({
        title: "Изменений нет",
        description: "Внесите правку в текст, чтобы обучить ИИ.",
        variant: "destructive",
      });
      return;
    }
    setLoading(true);
    try {
      const res = await submitCorrection({
        languageProfileId,
        targetLanguage,
        originalText,
        correctedText: corrected.trim(),
        userComment: comment.trim() || undefined,
        courseId,
        moduleId,
        lessonId,
        exerciseType,
      });
      toast({
        title: res.merged ? "Подтверждено существующее правило" : "Правило отправлено",
        description: res.rule_summary || "ИИ учтёт эту правку в следующих генерациях.",
      });
      onSubmitted?.(res.rule_summary);
      setOpen(false);
      setComment("");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Не удалось отправить правку";
      toast({ title: "Ошибка", description: msg, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const openDialog = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setCorrected(originalText);
    setOpen(true);
  };

  const triggerEl =
    variant === "hint" ? (
      <button
        type="button"
        aria-label="Сообщить об ошибке"
        onClick={openDialog}
        className={
          "inline-flex h-6 w-6 items-center justify-center rounded-full text-amber-500 hover:bg-amber-500/10 hover:text-amber-600 transition-colors " +
          (className ?? "")
        }
      >
        <AlertCircle className="h-4 w-4" />
      </button>
    ) : variant === "icon" ? (
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className={className}
        aria-label="Исправить"
        onClick={openDialog}
      >
        <Wand2 className="h-4 w-4" />
      </Button>
    ) : (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={className}
        onClick={openDialog}
      >
        <Wand2 className="h-4 w-4 mr-2" />
        Исправить
      </Button>
    );


  const trigger =
    variant === "hint" ? (
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>{triggerEl}</TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs">
            Тут ошибка? Подскажи как правильно, ТОЛКЪ запомнит!
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    ) : (
      triggerEl
    );

  return (
    <>
      {trigger}
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o) setCorrected(originalText);
        }}
      >

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Обучить нейросеть
          </DialogTitle>
          <DialogDescription>
            Исправьте сгенерированное предложение — ИИ извлечёт грамматическое
            правило и будет учитывать его в новых упражнениях.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Оригинал</Label>
            <div className="mt-1 rounded-md border bg-muted/40 p-3 text-sm">
              {originalText}
            </div>
          </div>

          <div>
            <Label htmlFor="corrected">Правильный вариант</Label>
            <Textarea
              id="corrected"
              value={corrected}
              onChange={(e) => setCorrected(e.target.value)}
              rows={3}
              maxLength={4000}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="comment">
              Комментарий <span className="text-muted-foreground">(необязательно)</span>
            </Label>
            <Textarea
              id="comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Например: после глаголов еды объект ставится в партитиве"
              className="mt-1"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={loading}
          >
            Отмена
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Обучаем...
              </>
            ) : (
              "Отправить правку"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
      </Dialog>
    </>
  );

}
