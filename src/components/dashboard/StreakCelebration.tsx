import { useEffect, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { StreakCalendar } from "./StreakCalendar";
import { useAuth } from "@/hooks/useAuth";
import { streakService, StreakData } from "@/services/streakService";

/**
 * Global listener for the `streak:extended` window event.
 * Shows a celebratory dialog with the StreakCalendar (cell ignites)
 * immediately after the user extends their streak — no need to open Dashboard.
 */
export const StreakCelebration = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<StreakData | null>(null);

  useEffect(() => {
    const handler = async () => {
      if (!user) return;
      try {
        const fresh = await streakService.getStreakData(user.id);
        setData(fresh);
        setOpen(true);
      } catch (e) {
        console.error("Failed to load streak data for celebration", e);
      }
    };
    window.addEventListener("streak:extended", handler as EventListener);
    return () => window.removeEventListener("streak:extended", handler as EventListener);
  }, [user]);

  if (!data) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md p-0 bg-transparent border-0 shadow-none">
        <StreakCalendar
          streakDays={data.currentStreak}
          longestStreak={data.longestStreak}
          lastWeekActivity={data.lastWeekActivity}
          celebrate
        />
      </DialogContent>
    </Dialog>
  );
};
