import { useEffect, useRef, useState } from "react";
import { Loader2, ImageOff, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface SmartImageProps {
  src: string;
  alt?: string;
  className?: string;
  imgClassName?: string;
  /** Max number of automatic retries with cache-bust before showing error. */
  maxRetries?: number;
  /** Initial delay between retries (ms). Doubles each attempt. */
  retryDelay?: number;
}

/**
 * Image wrapper that:
 *  - shows a loading spinner until the image is decoded;
 *  - retries on error (helps when a file was just uploaded and the CDN
 *    edge hasn't propagated yet) by appending a cache-busting query;
 *  - shows a fallback with a manual retry button if all retries fail.
 */
export const SmartImage = ({
  src,
  alt = "",
  className,
  imgClassName,
  maxRetries = 3,
  retryDelay = 800,
}: SmartImageProps) => {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const timerRef = useRef<number | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Reset when src changes
  useEffect(() => {
    setStatus("loading");
    setAttempt(0);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [src]);

  // If the image is already cached/complete by the time we mount or re-render,
  // the onLoad handler may never fire — sync state from the DOM.
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete) {
      if (img.naturalWidth > 0) {
        setStatus("ok");
      } else {
        handleError();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, attempt]);

  const url = attempt === 0 ? src : `${src}${src.includes("?") ? "&" : "?"}r=${attempt}`;

  const handleError = () => {
    if (attempt < maxRetries) {
      const delay = retryDelay * Math.pow(2, attempt);
      timerRef.current = window.setTimeout(() => {
        setAttempt((a) => a + 1);
        setStatus("loading");
      }, delay);
    } else {
      setStatus("error");
    }
  };

  const handleManualRetry = () => {
    setStatus("loading");
    setAttempt((a) => a + 1);
  };

  return (
    <div className={cn("relative", className)}>
      {status !== "error" && (
        <img
          key={url}
          ref={imgRef}
          src={url}
          alt={alt}
          onLoad={() => setStatus("ok")}
          onError={handleError}
          className={cn(
            "transition-opacity duration-300",
            status === "ok" ? "opacity-100" : "opacity-0",
            imgClassName,
          )}
        />
      )}

      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted/40 rounded-xl">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {status === "error" && (
        <div className="flex flex-col items-center justify-center gap-2 p-4 bg-muted/40 rounded-xl text-muted-foreground min-h-[8rem]">
          <ImageOff className="w-8 h-8" />
          <p className="text-xs">Не удалось загрузить изображение</p>
          <button
            type="button"
            onClick={handleManualRetry}
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <RefreshCw className="w-3 h-3" /> Повторить
          </button>
        </div>
      )}
    </div>
  );
};
