import { useEffect, useMemo, useState } from "react";
import { Bell, CheckCircle2, ClipboardList, X, Check, CheckCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { supabase } from "@/integrations/supabase/client";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface NotificationsButtonProps {
  userId: string;
}

interface NotifEvent {
  id: string;
  kind: "assigned" | "completed";
  title: string;
  teacherName: string | null;
  at: string;
}

const READ_KEY = (uid: string) => `tolk:notif:read:${uid}`;

export const NotificationsButton = ({ userId }: NotificationsButtonProps) => {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<NotifEvent[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const v = window.localStorage.getItem(READ_KEY(userId));
      return new Set(v ? (JSON.parse(v) as string[]) : []);
    } catch {
      return new Set();
    }
  });

  const persistRead = (next: Set<string>) => {
    setReadIds(next);
    try {
      window.localStorage.setItem(READ_KEY(userId), JSON.stringify([...next]));
    } catch {
      /* noop */
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("student_assignments")
        .select("id, title, teacher_id, created_at, completed_at, is_completed")
        .eq("student_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (!data || cancelled) return;

      const teacherIds = [...new Set(data.map((a) => a.teacher_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", teacherIds);
      const tMap = new Map((profiles || []).map((p) => [p.id, p.display_name as string]));

      const evts: NotifEvent[] = [];
      for (const a of data) {
        evts.push({
          id: `${a.id}-assigned`,
          kind: "assigned",
          title: a.title,
          teacherName: tMap.get(a.teacher_id) ?? null,
          at: a.created_at,
        });
        if (a.is_completed && a.completed_at) {
          evts.push({
            id: `${a.id}-completed`,
            kind: "completed",
            title: a.title,
            teacherName: tMap.get(a.teacher_id) ?? null,
            at: a.completed_at,
          });
        }
      }
      evts.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
      if (!cancelled) setEvents(evts.slice(0, 20));
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const visible = useMemo(
    () => events.filter((e) => !readIds.has(e.id)),
    [events, readIds],
  );
  const unreadCount = visible.length;

  const markOne = (id: string) => {
    const next = new Set(readIds);
    next.add(id);
    persistRead(next);
  };

  const markAll = () => {
    const next = new Set(readIds);
    visible.forEach((e) => next.add(e.id));
    persistRead(next);
  };

  const formatWhen = (iso: string) => {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "только что";
    if (mins < 60) return `${mins} мин назад`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} ч назад`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days} дн назад`;
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Уведомления"
          className="relative h-11 w-11 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 transition flex items-center justify-center"
        >
          <Bell className="w-5 h-5 text-white" />
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow ring-2 ring-primary"
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={10}
        alignOffset={-8}
        collisionPadding={8}
        className="w-[88vw] max-w-sm p-0 gap-0 border border-black/5 bg-white/95 backdrop-blur-xl text-slate-800 rounded-3xl overflow-hidden shadow-2xl origin-top-right"
      >
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-slate-100">
            <div className="flex items-center gap-2 text-base font-black text-slate-900">
              <Bell className="w-5 h-5 text-primary" /> Уведомления
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAll}
                  className="flex items-center gap-1 text-[12px] font-bold text-primary hover:bg-primary/10 px-2 py-1 rounded-lg transition"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Прочитать все
                </button>
              )}
              <PopoverPrimitive.Close className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition">
                <X className="w-4 h-4" />
              </PopoverPrimitive.Close>
            </div>
          </div>

          <div className="max-h-[60vh] overflow-y-auto p-3 space-y-2">
            {visible.length === 0 ? (
              <div className="text-center text-slate-400 text-sm py-8">
                Нет новых уведомлений
              </div>
            ) : (
              visible.map((e) => (
                <div
                  key={e.id}
                  className="group flex items-start gap-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-2xl p-3 transition"
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      e.kind === "completed" ? "bg-emerald-100" : "bg-amber-100"
                    }`}
                  >
                    {e.kind === "completed" ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <ClipboardList className="w-5 h-5 text-amber-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold text-slate-900 leading-snug">
                      {e.kind === "completed" ? "Задание зачтено" : "Новое задание"}
                    </div>
                    <div className="text-[12px] text-slate-600 truncate">{e.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {e.teacherName ? `${e.teacherName} · ` : ""}
                      {formatWhen(e.at)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => markOne(e.id)}
                    aria-label="Отметить как прочитанное"
                    className="shrink-0 h-7 w-7 rounded-full flex items-center justify-center text-slate-400 hover:text-primary hover:bg-primary/10 transition"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </motion.div>
      </PopoverContent>
    </Popover>
  );
};
