import { supabase } from "@/integrations/supabase/client";

export type ReviewRow = {
  id: string;
  user_id: string;
  album_id: string;
  tier: "holy_grail" | "active_rotation" | "lofi_beats" | "sonic_pollution";
  body: string | null;
  created_at: string;
  profiles: { username: string; display_name: string | null; avatar_url: string | null } | null;
};

const SELECT = "*, profiles(username, display_name, avatar_url)";

export async function recentReviews(limit = 20, excludeUserId?: string | null) {
  let query = supabase
    .from("reviews")
    .select(SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);
  // Signed-in users shouldn't see their own reviews in the community feed.
  if (excludeUserId) query = query.neq("user_id", excludeUserId);
  const { data, error } = await query;
  if (error) throw error;
  return data as unknown as ReviewRow[];
}

export async function albumReviews(albumId: string) {
  const { data, error } = await supabase.from("reviews").select(SELECT).eq("album_id", albumId).order("created_at", { ascending: false });
  if (error) throw error;
  return data as unknown as ReviewRow[];
}

export async function userReviews(userId: string) {
  const { data, error } = await supabase.from("reviews").select(SELECT).eq("user_id", userId).order("created_at", { ascending: false });
  if (error) throw error;
  return data as unknown as ReviewRow[];
}

const TIER_WEIGHTS: Record<ReviewRow["tier"], number> = {
  holy_grail: 4,
  active_rotation: 3,
  lofi_beats: 2,
  sonic_pollution: 0,
};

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
