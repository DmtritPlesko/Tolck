import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Rss, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { feedService, FeedPost } from "@/services/feedService";
import { FeedPostCard } from "@/components/feed/FeedPostCard";
import { EditFeedPostDialog } from "@/components/feed/EditFeedPostDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function MyFeedPosts({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeedPost | null>(null);
  const [editTarget, setEditTarget] = useState<FeedPost | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all = await feedService.list();
        if (cancelled) return;
        setPosts(all.filter((p) => p.author_id === userId));
      } catch {
        if (!cancelled) setPosts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const handleLike = async (post: FeedPost) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, liked_by_me: !p.liked_by_me, likes_count: p.likes_count + (p.liked_by_me ? -1 : 1) }
          : p,
      ),
    );
    try {
      await feedService.toggleLike(post.id);
    } catch (e) {
      const err = e as Error;
      toast.error("Не удалось", { description: err.message });
    }
  };

  const confirmDelete = async () => {
    const post = deleteTarget;
    setDeleteTarget(null);
    if (!post) return;
    try {
      await feedService.delete(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      toast.success("Публикация удалена из ленты");
    } catch (e) {
      const err = e as Error;
      toast.error("Не удалось удалить", { description: err.message });
    }
  };

  if (loading) {
    return (
      <div className="py-6 flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
      </div>
    );
  }

  if (posts.length === 0) return null;

  return (
    <>
      <section className="pt-1">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
              <Rss className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-foreground leading-tight">
                Мои публикации в ленте
              </h2>
              <p className="text-[11px] font-semibold text-muted-foreground">Всего: {posts.length}</p>
            </div>
          </div>
          <button
            onClick={() => navigate("/feed")}
            className="flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0"
          >
            В ленту
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-col gap-4 max-w-2xl mx-auto">
          {posts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              isOwn
              expanded={expandedId === post.id}
              onLike={() => handleLike(post)}
              onDelete={() => setDeleteTarget(post)}
              onEdit={() => setEditTarget(post)}
              onAdd={() => navigate("/courses")}
              onTogglePreview={() => setExpandedId((prev) => (prev === post.id ? null : post.id))}
              hideAdd
            />
          ))}
        </div>
      </section>

      <EditFeedPostDialog
        open={!!editTarget}
        onOpenChange={(o) => !o && setEditTarget(null)}
        post={editTarget}
        onSaved={(patch) => {
          const id = editTarget?.id;
          if (!id) return;
          setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
          setExpandedId(null);
        }}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить публикацию из ленты?</AlertDialogTitle>
            <AlertDialogDescription>
              Это действие необратимо. «{deleteTarget?.title}» перестанет отображаться в ленте, а связанные лайки и копии будут удалены. Сам материал в ваших курсах останется.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
