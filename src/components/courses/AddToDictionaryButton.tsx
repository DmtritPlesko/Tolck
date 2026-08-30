import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface Props {
  wordId: string;
  added: boolean;
  onAdd: (id: string) => void;
  onRemove?: (id: string) => void;
  className?: string;
}

export function AddToDictionaryButton({
  wordId,
  added,
  onAdd,
  onRemove,
  className,
}: Props) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-7 w-7 rounded-full transition-colors",
              added
                ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                : "bg-primary/10 text-primary hover:bg-primary/20",
              className
            )}
            onClick={(e) => {
              e.stopPropagation();
              if (added) onRemove?.(wordId);
              else onAdd(wordId);
            }}
            aria-label={
              added
                ? "Убрать из личного словаря"
                : "Добавить в свой личный словарь"
            }
          >
            {added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          {added ? "В вашем личном словаре" : "Добавить в свой личный словарь"}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
