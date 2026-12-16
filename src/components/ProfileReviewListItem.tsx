import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Heart, MessageCircle, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getAlbumSync, musicSource, type Album } from "@/lib/albums";
import { useAuth } from "@/lib/auth";
import { toggleReviewLike, type ReviewRow } from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { AlbumCover } from "./AlbumCover";
import { ReviewCommentsDialog } from "./ReviewCommentsDialog";
import { TierBadge } from "./TierBadge";

export function ProfileReviewListItem({
  review,
  onShare,
}: {
  review: ReviewRow;
  onShare?: ((review: ReviewRow, album: Album) => void) | undefined;
}) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const queryClient = useQueryClient();
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [optimisticLike, setOptimisticLike] = useState<{ liked: boolean; count: number } | null>(null);

  useEffect(() => {
    setOptimisticLike(null);
  }, [review.likedByMe, review.likeCount]);

  const { data: album, isLoading } = useQuery({
    queryKey: ["album", review.album_id],
    queryFn: async () => {
      const fetched = await musicSource.getAlbum(review.album_id);
      if (fetched) return fetched;
      return getAlbumSync(review.album_id) ?? null;
    },
    staleTime: 1000 * 60 * 30,
    enabled: Boolean(review.album_id),
  });

  const liked = optimisticLike ? optimisticLike.liked : review.likedByMe;
  const likeCount = optimisticLike ? optimisticLike.count : review.likeCount;

  const likeMutation = useMutation({
    mutationFn: async (currentlyLiked: boolean) => {
      if (!userId) throw new Error("Sign in to like reviews");
      return toggleReviewLike({
        reviewId: review.id,
        userId,
        currentlyLiked,
      });
    },
    onMutate: (currentlyLiked) => {
      const nextLiked = !currentlyLiked;
      const baseCount = optimisticLike ? optimisticLike.count : review.likeCount;
      setOptimisticLike({
        liked: nextLiked,
        count: Math.max(0, baseCount + (nextLiked ? 1 : -1)),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: Error) => {
      setOptimisticLike(null);
      toast.error(err.message || "Could not update like");
    },
  });

  const handleLikeClick = () => {
    if (!userId) {
      toast.message("Sign in to like reviews");
      return;
    }
    if (likeMutation.isPending) return;
    likeMutation.mutate(liked);
  };

  const handleRowClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    setCommentsOpen(true);
  };

  const timeAgo = formatDistanceToNow(new Date(review.created_at), { addSuffix: true });
  const albumLabel = album ? `${album.title} · ${album.artist}` : undefined;

  return (
    <>
      <div
        onClick={handleRowClick}
        className="flex cursor-pointer gap-3.5 rounded-xl border border-border/60 bg-card/60 p-3.5 transition-colors hover:bg-card hover:border-border"
      >
        <div className="w-20 shrink-0 sm:w-24">
          {isLoading ? (
            <div className="aspect-square w-full animate-pulse rounded-md bg-muted" />
          ) : album ? (
            <Link to="/album/$id" params={{ id: album.id }}>
              <AlbumCover album={album} />
            </Link>
          ) : (
            <div className="aspect-square w-full rounded-md bg-muted/40" />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              {isLoading ? (
                <div className="h-5 w-40 animate-pulse rounded bg-muted" />
              ) : album ? (
                <Link
                  to="/album/$id"
                  params={{ id: album.id }}
                  className="truncate text-base font-bold text-foreground hover:underline"
                >
                  {album.title}
                </Link>
              ) : (
                <span className="truncate text-base font-bold text-foreground">Unknown Album</span>
              )}
              <div className="shrink-0">
                <TierBadge tier={review.tier} />
              </div>
            </div>

            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {album ? `${album.artist} · ${album.year} · ` : ""}
              {timeAgo}
            </p>

            {review.body && (
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-foreground/90">
                {review.body}
              </p>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleLikeClick}
                aria-pressed={liked}
                aria-label="Like review"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-semibold transition-colors hover:bg-elevated",
                  liked ? "text-rose-400" : "hover:text-foreground",
                )}
              >
                <Heart className={cn("h-4 w-4 transition-transform", liked && "scale-110 fill-current")} />
                <span>{likeCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setCommentsOpen(true)}
                aria-label="View review comments"
                className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-semibold transition-colors hover:bg-elevated hover:text-foreground"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{review.commentCount}</span>
              </button>
            </div>

            {onShare && album && (
              <button
                type="button"
                onClick={() => onShare(review, album)}
                aria-label={`Share review of ${album.title}`}
                className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
              >
                <Share2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <ReviewCommentsDialog
        review={review}
        album={album}
        albumLabel={albumLabel}
        liked={liked}
        likeCount={likeCount}
        onToggleLike={handleLikeClick}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
      />
    </>
  );
}
