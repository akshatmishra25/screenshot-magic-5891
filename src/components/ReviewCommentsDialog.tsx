import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { CornerDownRight, Heart, MessageCircle, Send, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Album } from "@/lib/albums";
import { useAuth } from "@/lib/auth";
import {
  buildCommentTree,
  createReviewComment,
  deleteReviewComment,
  fetchReviewComments,
  type ReviewCommentNode,
  type ReviewRow,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { AlbumCover } from "./AlbumCover";
import { TierBadge } from "./TierBadge";

type ReplyTarget = {
  id: string;
  authorName: string;
};

function CommentAuthorAvatar({ name, avatarUrl }: { name: string; avatarUrl: string | null | undefined }) {
  if (avatarUrl) {
    return <img src={avatarUrl} alt={name} className="h-7 w-7 shrink-0 rounded-full object-cover" />;
  }
  return (
    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-bold text-foreground">
      {name[0]?.toUpperCase() || "L"}
    </div>
  );
}

function CommentThreadItem({
  node,
  depth,
  currentUserId,
  onReply,
  onDelete,
  deletingId,
}: {
  node: ReviewCommentNode;
  depth: number;
  currentUserId: string | null;
  onReply: (target: ReplyTarget) => void;
  onDelete: (commentId: string) => void;
  deletingId: string | null;
}) {
  const authorName = node.profiles?.display_name || node.profiles?.username || "Listener";
  const timeAgo = formatDistanceToNow(new Date(node.created_at), { addSuffix: true });
  const isOwner = currentUserId === node.user_id;

  return (
    <div className={cn(depth > 0 && "mt-3 border-l border-border/70 pl-3")}>
      <div className="flex gap-2.5">
        <CommentAuthorAvatar name={authorName} avatarUrl={node.profiles?.avatar_url} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            {node.profiles ? (
              <Link
                to="/u/$username"
                params={{ username: node.profiles.username }}
                className="font-bold text-foreground hover:underline"
              >
                {authorName}
              </Link>
            ) : (
              <span className="font-bold text-foreground">{authorName}</span>
            )}
            <span className="text-muted-foreground">{timeAgo}</span>
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground/90">{node.body}</p>
          <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={() => onReply({ id: node.id, authorName })}
              className="inline-flex items-center gap-1 font-semibold transition-colors hover:text-foreground"
            >
              <CornerDownRight className="h-3 w-3" />
              Reply
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => onDelete(node.id)}
                disabled={deletingId === node.id}
                className="inline-flex items-center gap-1 font-semibold transition-colors hover:text-destructive disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                {deletingId === node.id ? "Deleting…" : "Delete"}
              </button>
            )}
          </div>
        </div>
      </div>

      {node.replies.length > 0 && (
        <div className={cn(depth < 2 ? "ml-3" : "")}>
          {node.replies.map((reply) => (
            <CommentThreadItem
              key={reply.id}
              node={reply}
              depth={depth + 1}
              currentUserId={currentUserId}
              onReply={onReply}
              onDelete={onDelete}
              deletingId={deletingId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ReviewCommentsDialog({
  review,
  album,
  albumLabel,
  liked = review.likedByMe,
  likeCount = review.likeCount,
  onToggleLike,
  open,
  onOpenChange,
}: {
  review: ReviewRow;
  album?: Album | null | undefined;
  albumLabel?: string | undefined;
  liked?: boolean;
  likeCount?: number;
  onToggleLike?: (() => void) | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [replyingTo, setReplyingTo] = useState<ReplyTarget | null>(null);

  useEffect(() => {
    if (!open) {
      setReplyingTo(null);
      setDraft("");
    }
  }, [open]);

  const commentsQuery = useQuery({
    queryKey: ["review-comments", review.id],
    queryFn: () => fetchReviewComments(review.id),
    enabled: open,
  });

  const postMutation = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error("Sign in to post a comment.");
      return createReviewComment({
        reviewId: review.id,
        userId,
        body: draft,
        parentId: replyingTo?.id ?? null,
      });
    },
    onSuccess: async () => {
      setDraft("");
      setReplyingTo(null);
      await queryClient.invalidateQueries({ queryKey: ["review-comments", review.id] });
      await queryClient.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId: string) => deleteReviewComment(commentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["review-comments", review.id] });
      await queryClient.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reviewerName = review.profiles?.display_name || review.profiles?.username || "Listener";
  const tree = buildCommentTree(commentsQuery.data ?? []);
  const commentTotal = commentsQuery.data?.length ?? review.commentCount;

  const handleSelectReply = (target: ReplyTarget) => {
    if (!userId) {
      toast.message("Sign in to reply to comments");
      return;
    }
    setReplyingTo(target);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border px-5 py-4 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <MessageCircle className="h-4 w-4 text-primary" />
            <span>Review discussion</span>
            <span className="text-xs font-normal tabular-nums text-muted-foreground">({commentTotal})</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {albumLabel ? `${reviewerName} on ${albumLabel}` : `Review by ${reviewerName}`}
          </DialogDescription>
        </DialogHeader>

        <div className="border-b border-border/70 bg-elevated/40 px-5 py-3.5">
          <div className="flex gap-3">
            {album && (
              <Link
                to="/album/$id"
                params={{ id: album.id }}
                onClick={() => onOpenChange(false)}
                className="w-14 shrink-0 transition-opacity hover:opacity-90"
              >
                <AlbumCover album={album} />
              </Link>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {review.profiles ? (
                  <Link
                    to="/u/$username"
                    params={{ username: review.profiles.username }}
                    onClick={() => onOpenChange(false)}
                    className="text-sm font-bold hover:underline"
                  >
                    {reviewerName}
                  </Link>
                ) : (
                  <span className="text-sm font-bold">{reviewerName}</span>
                )}
                <TierBadge tier={review.tier} />
              </div>
              {album && (
                <Link
                  to="/album/$id"
                  params={{ id: album.id }}
                  onClick={() => onOpenChange(false)}
                  className="mt-0.5 block truncate text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  {album.title} · {album.artist}
                </Link>
              )}
              {review.body && (
                <p className="mt-1.5 whitespace-pre-wrap text-sm text-foreground/90">“{review.body}”</p>
              )}
              {onToggleLike && (
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={onToggleLike}
                    aria-pressed={liked}
                    aria-label={liked ? `Unlike review by ${reviewerName}` : `Like review by ${reviewerName}`}
                    className={cn(
                      "inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors hover:bg-elevated",
                      liked ? "text-like" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Heart className={cn("h-3.5 w-3.5", liked && "fill-current")} />
                    <span>{likeCount}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {commentsQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading comments…</p>
          ) : commentsQuery.isError ? (
            <p className="text-sm text-destructive">Could not load comments right now.</p>
          ) : tree.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comments yet. Start the thread below.</p>
          ) : (
            tree.map((node) => (
              <CommentThreadItem
                key={node.id}
                node={node}
                depth={0}
                currentUserId={userId}
                onReply={handleSelectReply}
                onDelete={(id) => deleteMutation.mutate(id)}
                deletingId={deleteMutation.isPending ? (deleteMutation.variables ?? null) : null}
              />
            ))
          )}
        </div>

        <div className="border-t border-border bg-card px-5 py-3.5">
          {userId ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim() || postMutation.isPending) return;
                postMutation.mutate();
              }}
              className="space-y-2"
            >
              {replyingTo && (
                <div className="flex items-center justify-between rounded-md bg-elevated px-2.5 py-1 text-xs text-muted-foreground">
                  <span>
                    Replying to <span className="font-semibold text-foreground">{replyingTo.authorName}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    aria-label="Cancel reply"
                    className="rounded p-0.5 hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  aria-label={replyingTo ? `Reply to ${replyingTo.authorName}` : "Add a comment"}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={500}
                  placeholder={replyingTo ? `Reply to ${replyingTo.authorName}…` : "Add a comment…"}
                  className="flex-1 rounded-full border border-border bg-elevated px-4 py-2 text-sm outline-none ring-primary focus:ring-2"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || postMutation.isPending}
                  aria-label="Post comment"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Sign in to comment or reply.</span>
              <Link to="/auth" className="font-bold text-primary hover:underline">
                Sign in
              </Link>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
