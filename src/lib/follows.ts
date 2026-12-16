import { supabase } from "@/integrations/supabase/client";

export type FollowStats = {
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
};

export type FollowProfileItem = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

export async function getFollowStats(profileId: string, viewerId?: string | null): Promise<FollowStats> {
  const [followersRes, followingRes, mineRes] = await Promise.all([
    supabase
      .from("user_follows")
      .select("follower_id", { count: "exact" })
      .eq("following_id", profileId)
      .limit(0),
    supabase
      .from("user_follows")
      .select("following_id", { count: "exact" })
      .eq("follower_id", profileId)
      .limit(0),
    viewerId && viewerId !== profileId
      ? supabase
          .from("user_follows")
          .select("follower_id")
          .eq("follower_id", viewerId)
          .eq("following_id", profileId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (followersRes.error || followingRes.error || mineRes.error) {
    const err = followersRes.error || followingRes.error || mineRes.error;
    // Graceful fallback if migration 0005 hasn't been applied yet
    if (!err?.message || err.message.includes("user_follows") || err.code === "PGRST205" || err.code === "42P01") {
      return { followersCount: 0, followingCount: 0, isFollowing: false };
    }
    throw err;
  }

  return {
    followersCount: followersRes.count ?? 0,
    followingCount: followingRes.count ?? 0,
    isFollowing: Boolean(mineRes.data),
  };
}

export async function toggleFollow(input: {
  followerId: string;
  followingId: string;
  currentlyFollowing: boolean;
}): Promise<boolean> {
  if (input.followerId === input.followingId) {
    throw new Error("You cannot follow yourself.");
  }

  if (input.currentlyFollowing) {
    const { error } = await supabase
      .from("user_follows")
      .delete()
      .eq("follower_id", input.followerId)
      .eq("following_id", input.followingId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase
    .from("user_follows")
    .upsert(
      { follower_id: input.followerId, following_id: input.followingId },
      { onConflict: "follower_id,following_id" },
    );
  if (error) throw error;
  return true;
}

export async function fetchFollowList(
  profileId: string,
  kind: "followers" | "following",
): Promise<FollowProfileItem[]> {
  if (kind === "followers") {
    const { data, error } = await supabase
      .from("user_follows")
      .select("profiles!user_follows_follower_id_fkey(id, username, display_name, avatar_url)")
      .eq("following_id", profileId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? [])
      .map((row) => (row as unknown as { profiles: FollowProfileItem | null }).profiles)
      .filter((p): p is FollowProfileItem => p !== null);
  }

  const { data, error } = await supabase
    .from("user_follows")
    .select("profiles!user_follows_following_id_fkey(id, username, display_name, avatar_url)")
    .eq("follower_id", profileId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? [])
    .map((row) => (row as unknown as { profiles: FollowProfileItem | null }).profiles)
    .filter((p): p is FollowProfileItem => p !== null);
}
