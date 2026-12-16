import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageCircle, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { toggleReviewLike, type ReviewRow } from "@/lib/reviews";
import { musicSource, getAlbumSync } from "@/lib/albums";
import { cn } from "@/lib/utils";
import { AlbumCover } from "./AlbumCover";
import { ReviewCommentsDialog } from "./ReviewCommentsDialog";
import { TierBadge } from "./TierBadge";

export function ReviewCard({ review, showAlbum = true, onShare }: { review: ReviewRow; showAlbum?: boolean; onShare?: () => void }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const queryClient = useQueryClient();
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [optimisticLike, setOptimisticLike] = useState<{ liked: boolean; count: number } | null>(null);

  useEffect(() => {
    setOptimisticLike(null);
  }, [review.likedByMe, review.likeCount]);

  // Use TanStack Query to asynchronously fetch album details from musicSource (Spotify)
  const { data: album, isLoading } = useQuery({
    queryKey: ["album", review.album_id],
    queryFn: async () => {
      // Try async musicSource first (Spotify API)
      const fetchedAlbum = await musicSource.getAlbum(review.album_id);
      if (fetchedAlbum) return fetchedAlbum;
      // Fallback to static synchronous catalog if needed
      return getAlbumSync(review.album_id) ?? null;
    },
    // Keep in cache for 30 minutes to minimize API calls
    staleTime: 1000 * 60 * 30,
    enabled: showAlbum && Boolean(review.album_id),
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

  const name = review.profiles?.display_name || review.profiles?.username || "Listener";
  const albumLabel = album ? `${album.title} · ${album.artist}` : undefined;

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    setCommentsOpen(true);
  };

  return (
    <>
      <div
        onClick={handleCardClick}
        className="flex w-full cursor-pointer gap-3 rounded-lg bg-card p-3 transition-colors hover:bg-card/85 hover:ring-1 hover:ring-border/70"
      >
        {showAlbum && (
          <div className="w-16 shrink-0">
            {isLoading ? (
              // Skeleton loader while Spotify album artwork loads
              <div className="aspect-square w-full animate-pulse rounded-md bg-muted" />
            ) : album ? (
              <Link to="/album/$id" params={{ id: album.id }}>
                <AlbumCover album={album} />
              </Link>
            ) : (
              <div className="aspect-square w-full rounded-md bg-muted/40" />
            )}
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {review.profiles && (
                <Link
                  to="/u/$username"
                  params={{ username: review.profiles.username }}
                  className="truncate text-sm font-bold hover:underline"
                >
                  {name}
                </Link>
              )}
              <TierBadge tier={review.tier} />
            </div>
            {onShare && (
              <button
                type="button"
                onClick={onShare}
                aria-label={`Share review of ${name}`}
                className="shrink-0 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
              >
                <Share2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {showAlbum && (
            <div className="mt-0.5">
              {isLoading ? (
                <div className="h-3 w-32 animate-pulse rounded bg-muted" />
              ) : album ? (
                <p className="truncate text-xs text-muted-foreground">
                  {album.title} · {album.artist}
                </p>
              ) : (
                <p className="truncate text-xs text-muted-foreground">Unknown Album</p>
              )}
            </div>
          )}

          {review.body && (
            <p className="mt-1 line-clamp-3 text-sm text-foreground/85">
              “{review.body}”
            </p>
          )}

          <div className="mt-2 flex items-center gap-3 pt-0.5 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={handleLikeClick}
              aria-pressed={liked}
              aria-label={liked ? `Unlike review by ${name}` : `Like review by ${name}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-semibold transition-colors hover:bg-elevated",
                liked ? "text-rose-400" : "hover:text-foreground",
              )}
            >
              <Heart className={cn("h-3.5 w-3.5 transition-transform", liked && "scale-110 fill-current")} />
              <span>{likeCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              aria-label={`Comments on review by ${name}`}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-semibold transition-colors hover:bg-elevated hover:text-foreground"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{review.commentCount}</span>
            </button>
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