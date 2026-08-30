import { BookOpen, Star } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

export interface FeedLessonMapItem {
  id: string;
  title: string;
  description?: string | null;
  word_count?: number;
}

interface Props {
  lessons: FeedLessonMapItem[];
  className?: string;
  compact?: boolean;
  onSelectLesson?: (lesson: FeedLessonMapItem) => void;
}


const nodeColors = [
  "bg-primary shadow-primary/30",
  "bg-secondary shadow-secondary/30",
  "bg-accent shadow-accent/30",
  "bg-green shadow-green/30",
];

/**
 * Read-only "lesson map" for the feed preview. Visually inspired by the
 * student LessonPath, but without progress logic, navigation, or edit actions.
 *
 * The map is rendered inside a single responsive SVG coordinate system. The
 * container preserves the SVG aspect-ratio, so the path and the node labels
 * always stay aligned and never "jump" when the panel is scrolled.
 */
export function FeedLessonMap({ lessons, className, compact, onSelectLesson }: Props) {
  const gradientId = useId();


  const VIEW_W = compact ? 150 : 260;
  const NODE = compact ? 36 : 60;
  const STEP_Y = compact ? 64 : 108;
  const AMPLITUDE = compact ? 30 : 70;
  const TOP_PAD = compact ? 24 : 46;
  const BOTTOM_PAD = compact ? 24 : 46;
  const LABEL_W = compact ? 78 : 110;
  const ICON_SIZE = compact ? 12 : 16;

  const cx = VIEW_W / 2;
  const points = lessons.map((_, i) => ({
    x: cx + Math.sin((i / 1.6) * Math.PI) * AMPLITUDE,
    y: TOP_PAD + i * STEP_Y,
  }));
  const height =
    (lessons.length > 0 ? points[points.length - 1].y : 0) + BOTTOM_PAD;

  const buildPath = () => {
    if (points.length === 0) return "";
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const midY = (p0.y + p1.y) / 2;
      d += ` C ${p0.x} ${midY}, ${p1.x} ${midY}, ${p1.x} ${p1.y}`;
    }
    return d;
  };
  const pathD = buildPath();

  const nodeWidthPct = (NODE / VIEW_W) * 100;
  const labelWidthPct = (LABEL_W / VIEW_W) * 100;

  return (
    <div className={cn("relative w-full", className)}>
      <div
        className="relative mx-auto w-full"
        style={{
          maxWidth: VIEW_W,
          aspectRatio: `${VIEW_W} / ${height}`,
        }}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${height}`}
          className="absolute inset-0 w-full h-full"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`feedPathGradient-${gradientId}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor="hsl(var(--primary))"
                stopOpacity="0.55"
              />
              <stop
                offset="50%"
                stopColor="hsl(var(--secondary))"
                stopOpacity="0.5"
              />
              <stop
                offset="100%"
                stopColor="hsl(var(--accent))"
                stopOpacity="0.55"
              />
            </linearGradient>
          </defs>
          <path
            d={pathD}
            fill="none"
            stroke="hsl(var(--primary) / 0.22)"
            strokeWidth={compact ? 8 : 12}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke={`url(#feedPathGradient-${gradientId})`}
            strokeWidth={compact ? 3 : 4}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={compact ? "3 3" : "6 6"}
          />
        </svg>

        {lessons.map((lesson, index) => {
          const color = nodeColors[index % nodeColors.length];
          const p = points[index];
          const Icon = index === lessons.length - 1 ? Star : BookOpen;
          const leftPct = (p.x / VIEW_W) * 100;
          const topPct = (p.y / height) * 100;
          return (
            <div
              key={lesson.id}
              className="absolute flex flex-col items-center gap-1"
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                transform: "translate(-50%, -50%)",
                width: `${nodeWidthPct}%`,
                maxWidth: NODE,
              }}
            >
              <button
                type="button"
                disabled={!onSelectLesson}
                onClick={() => onSelectLesson?.(lesson)}
                className={cn(
                  "rounded-full flex items-center justify-center aspect-square w-full text-white shadow-lg ring-2 ring-white/70 transition-transform",
                  onSelectLesson &&
                    "cursor-pointer hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40",
                  color,
                )}
                title={onSelectLesson ? `Посмотреть урок: ${lesson.title}` : lesson.title}
                aria-label={`Посмотреть урок ${lesson.title}`}
              >
                <div className="flex flex-col items-center leading-none">
                  <Icon
                    className="opacity-90"
                    style={{ width: ICON_SIZE, height: ICON_SIZE }}
                  />
                  <span
                    className={cn(
                      "font-bold mt-0.5",
                      compact ? "text-[10px]" : "text-xs",
                    )}
                  >
                    {index + 1}
                  </span>
                </div>
              </button>

              <p
                className={cn(
                  "font-medium text-foreground text-center line-clamp-2 leading-tight",
                  compact ? "text-[10px]" : "text-[11px]",
                )}
                style={{ maxWidth: `${labelWidthPct}%`, minWidth: 0 }}
              >
                {lesson.title}
              </p>
              {typeof lesson.word_count === "number" &&
                lesson.word_count > 0 && (
                  <span
                    className={cn(
                      "text-muted-foreground",
                      compact ? "text-[9px]" : "text-[10px]",
                    )}
                  >
                    {lesson.word_count} слов
                  </span>
                )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
