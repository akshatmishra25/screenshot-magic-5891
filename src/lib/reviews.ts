import { supabase } from "@/integrations/supabase/client";

export type ReviewProfile = {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

export type ReviewRow = {
  id: string;
  user_id: string;
  album_id: string;
  tier: "holy_grail" | "active_rotation" | "lofi_beats" | "sonic_pollution";
  body: string | null;
  created_at: string;
  profiles: ReviewProfile | null;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
};

export type ReviewCommentRow = {
  id: string;
  review_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  profiles: ReviewProfile | null;
};

export type ReviewCommentNode = ReviewCommentRow & {
  replies: ReviewCommentNode[];
};

type RawReviewRow = Omit<ReviewRow, "likeCount" | "likedByMe" | "commentCount"> & {
  review_likes?: Array<{ user_id: string }> | null;
  review_comments?: Array<{ id?: string; count?: number }> | null;
};

const BASE_SELECT = "*, profiles!reviews_user_id_fkey(username, display_name, avatar_url)";
const ENGAGEMENT_SELECT = `${BASE_SELECT}, review_likes!review_likes_review_id_fkey(user_id), review_comments!review_comments_review_id_fkey(id)`;

function mapReviewRows(rows: RawReviewRow[], viewerUserId?: string | null): ReviewRow[] {
  return rows.map(({ review_likes, review_comments, ...rest }) => {
    const likes = Array.isArray(review_likes) ? review_likes : [];
    const comments = Array.isArray(review_comments) ? review_comments : [];
    const commentCount =
      comments.length === 1 && typeof comments[0]?.count === "number"
        ? comments[0].count
        : comments.length;
    return {
      ...rest,
      likeCount: likes.length,
      likedByMe: Boolean(viewerUserId && likes.some((like) => like.user_id === viewerUserId)),
      commentCount,
    };
  });
}

async function runReviewQuery(
  buildQuery: (select: string) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
  viewerUserId?: string | null,
): Promise<ReviewRow[]> {
  const { data, error } = await buildQuery(ENGAGEMENT_SELECT);
  if (!error) {
    return mapReviewRows((data ?? []) as RawReviewRow[], viewerUserId);
  }
  console.warn("Engagement review query failed, falling back to base review select:", error.message);
  const fallback = await buildQuery(BASE_SELECT);
  if (fallback.error) throw fallback.error;
  return mapReviewRows((fallback.data ?? []) as RawReviewRow[], viewerUserId);
}

export async function recentReviews(limit = 20, excludeUserId?: string | null, viewerUserId: string | null = excludeUserId ?? null) {
  return runReviewQuery((select) => {
    let query = supabase
      .from("reviews")
      .select(select)
      .order("created_at", { ascending: false })
      .limit(limit);
    // Signed-in users shouldn't see their own reviews in the community feed.
    if (excludeUserId) query = query.neq("user_id", excludeUserId);
    return query;
  }, viewerUserId);
}

export async function albumReviews(albumId: string, viewerUserId?: string | null) {
  return runReviewQuery(
    (select) =>
      supabase
        .from("reviews")
        .select(select)
        .eq("album_id", albumId)
        .order("created_at", { ascending: false }),
    viewerUserId,
  );
}

export async function userReviews(userId: string, viewerUserId?: string | null) {
  return runReviewQuery(
    (select) =>
      supabase
        .from("reviews")
        .select(select)
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
    viewerUserId,
  );
}

export async function toggleReviewLike(input: {
  reviewId: string;
  userId: string;
  currentlyLiked: boolean;
}): Promise<boolean> {
  if (input.currentlyLiked) {
    const { error } = await supabase
      .from("review_likes")
      .delete()
      .eq("review_id", input.reviewId)
      .eq("user_id", input.userId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase
    .from("review_likes")
    .upsert(
      { review_id: input.reviewId, user_id: input.userId },
      { onConflict: "review_id,user_id" },
    );
  if (error) throw error;
  return true;
}

const COMMENT_SELECT =
  "id, review_id, user_id, parent_id, body, created_at, profiles!review_comments_user_id_fkey(username, display_name, avatar_url)";

export async function fetchReviewComments(reviewId: string): Promise<ReviewCommentRow[]> {
  const { data, error } = await supabase
    .from("review_comments")
    .select(COMMENT_SELECT)
    .eq("review_id", reviewId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as ReviewCommentRow[];
}

export async function createReviewComment(input: {
  reviewId: string;
  userId: string;
  body: string;
  parentId?: string | null;
}): Promise<ReviewCommentRow> {
  const trimmed = input.body.trim();
  if (!trimmed) throw new Error("Write a comment before posting.");
  const { data, error } = await supabase
    .from("review_comments")
    .insert({
      review_id: input.reviewId,
      user_id: input.userId,
      parent_id: input.parentId ?? null,
      body: trimmed.slice(0, 500),
    })
    .select(COMMENT_SELECT)
    .single();
  if (error) throw error;
  return data as unknown as ReviewCommentRow;
}

export async function deleteReviewComment(commentId: string): Promise<void> {
  const { error } = await supabase
    .from("review_comments")
    .delete()
    .eq("id", commentId);
  if (error) throw error;
}

/** Builds a chronological nested reply tree from flat comment rows. */
export function buildCommentTree(comments: ReviewCommentRow[]): ReviewCommentNode[] {
  const nodes = new Map<string, ReviewCommentNode>();
  const roots: ReviewCommentNode[] = [];

  for (const comment of comments) {
    nodes.set(comment.id, { ...comment, replies: [] });
  }

  for (const comment of comments) {
    const node = nodes.get(comment.id);
    if (!node) continue;
    const parent = comment.parent_id ? nodes.get(comment.parent_id) : undefined;
    if (parent) {
      parent.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

const TIER_WEIGHTS: Record<ReviewRow["tier"], number> = {
  holy_grail: 4,
  active_rotation: 3,
  lofi_beats: 2,
  sonic_pollution: 0,
};

/**
 * Compares two reviews by community prominence: likes first, written reviews over bare logs,
 * then vibe-tier prestige and recency.
 */
export function compareTopReviews(a: ReviewRow, b: ReviewRow): number {
  if (b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
  const aHasBody = Boolean(a.body?.trim());
  const bHasBody = Boolean(b.body?.trim());
  if (aHasBody !== bHasBody) return bHasBody ? 1 : -1;
  const tierDiff = (TIER_WEIGHTS[b.tier] ?? 0) - (TIER_WEIGHTS[a.tier] ?? 0);
  if (tierDiff !== 0) return tierDiff;
  return Date.parse(b.created_at) - Date.parse(a.created_at);
}

/** Returns reviews sorted from highest community prominence down. */
export function sortTopReviews(reviews: ReviewRow[]): ReviewRow[] {
  return [...reviews].sort(compareTopReviews);
}

/** Selects the top N reviews to highlight when sharing a listener's profile. */
export function selectTopProfileReviews(reviews: ReviewRow[], limit = 3): ReviewRow[] {
  return sortTopReviews(reviews).slice(0, limit);
}

/** Returns top album IDs ranked across Lyniv by vibe-tier score and review volume. */
export async function topCommunityAlbumIds(limit = 10): Promise<string[]> {
  const { data, error } = await supabase
    .from("reviews")
    .select("album_id, tier")
    .limit(500);
  if (error) throw error;

  const stats = new Map<string, { score: number; count: number }>();
  for (const row of data ?? []) {
    const prev = stats.get(row.album_id) ?? { score: 0, count: 0 };
    stats.set(row.album_id, {
      score: prev.score + (TIER_WEIGHTS[row.tier] ?? 0),
      count: prev.count + 1,
    });
  }

  return Array.from(stats.entries())
    .sort((a, b) => b[1].score - a[1].score || b[1].count - a[1].count)
    .slice(0, limit)
    .map(([albumId]) => albumId);
}
