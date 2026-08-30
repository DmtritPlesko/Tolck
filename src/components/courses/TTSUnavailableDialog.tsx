import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import sadCapybara from "@/assets/sad-capybara.png";

interface TTSUnavailableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TTSUnavailableDialog({ open, onOpenChange }: TTSUnavailableDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm text-center">
        <img
          src={sadCapybara}
          alt="Sad capybara"
          className="w-40 h-40 mx-auto object-contain mb-2"
        />
        <h3 className="text-lg font-bold text-foreground">
          Озвучка пока недоступна
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Мы работаем над качественной озвучкой для всех языков. 
          Сейчас озвучка доступна только для английского языка. 
          Скоро добавим поддержку остальных!
        </p>
        <Button onClick={() => onOpenChange(false)} className="mt-3">
          Понятно
        </Button>
      </DialogContent>
    </Dialog>
  );
}
