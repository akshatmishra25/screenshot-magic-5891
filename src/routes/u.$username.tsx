import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import {
  Calendar,
  ChevronDown,
  LayoutGrid,
  List,
  Search,
  Share2,
  SquarePen,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { getFollowStats, toggleFollow } from "@/lib/follows";
import { selectTopProfileReviews, sortTopReviews, userReviews, type ReviewRow } from "@/lib/reviews";
import { musicSource, getAlbumSync, type Album } from "@/lib/albums";
import { TIERS, tierById, type TierId } from "@/lib/tiers";
import { AlbumCard } from "@/components/AlbumCard";
import { AppShell } from "@/components/AppShell";
import { FollowListDialog } from "@/components/FollowListDialog";
import { ProfileReviewListItem } from "@/components/ProfileReviewListItem";
import { ShareProfileDialog } from "@/components/ShareProfileDialog";
import { ShareReviewDialog } from "@/components/ShareReviewDialog";
import { TierGlyph } from "@/components/TierIcon";
import type { ShareCardData } from "@/lib/share-card";
import { SPOTIFY_BUSINESS_TIER } from "@/lib/feature-flags";
import { disconnectSpotifyLink, getSpotifyLinkStatus, startSpotifyLink } from "@/lib/spotify-link.functions";
import { cn } from "@/lib/utils";

type ProfileSharePreview = {
  displayName: string;
  username: string;
  description: string;
};

async function loadPublicProfilePreview(username: string): Promise<ProfileSharePreview | null> {
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, username, display_name, bio")
      .eq("username", username)
      .maybeSingle();

    if (!profile) return null;

    const displayName = profile.display_name || profile.username;
    const reviews = await userReviews(profile.id, null);
    const top = selectTopProfileReviews(reviews, 3);

    if (top.length === 0) {
      return {
        displayName,
        username: profile.username,
        description: profile.bio?.trim() || `Listen history and vibe tiers for @${profile.username} on Lyniv.`,
      };
    }

    const highlights = top
      .map((r) => {
        const tier = tierById(r.tier);
        const knownAlbum = getAlbumSync(r.album_id);
        const subject = knownAlbum ? `${knownAlbum.title} (${knownAlbum.artist})` : tier.name;
        const quote = r.body?.trim() ? `“${r.body.trim().slice(0, 60)}${r.body.trim().length > 60 ? "…" : ""}”` : "";
        return quote ? `${tier.emoji} ${subject}: ${quote}` : `${tier.emoji} ${subject}`;
      })
      .join(" · ");

    return {
      displayName,
      username: profile.username,
      description: `Top reviews (${reviews.length} total): ${highlights}`,
    };
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/u/$username")({
  loader: ({ params }) => loadPublicProfilePreview(params.username),
  head: ({ params, loaderData }) => {
    const title = loaderData
      ? `${loaderData.displayName} (@${loaderData.username}) — Lyniv`
      : `@${params.username} — Lyniv`;
    const description =
      loaderData?.description ??
      `Albums logged by @${params.username}, sorted into four vibe tiers on Lyniv.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
    };
  },
  component: ProfilePage,
});

function ReviewAlbumCard({ review, onShare }: { review: ReviewRow; onShare?: ((review: ReviewRow, album: Album) => void) | undefined }) {
  const { data: album, isLoading } = useQuery({
    queryKey: ["album", review.album_id],
    queryFn: async () => {
      const fetchedAlbum = await musicSource.getAlbum(review.album_id);
      if (fetchedAlbum) return fetchedAlbum;
      return getAlbumSync(review.album_id) ?? null;
    },
    staleTime: 1000 * 60 * 30,
    enabled: Boolean(review.album_id),
  });

  if (isLoading) {
    return <div className="aspect-square w-full animate-pulse rounded-lg bg-muted/60" />;
  }

  if (!album) return null;

  return (
    <div className="group relative">
      <AlbumCard album={album} />
      {onShare && (
        <button
          type="button"
          aria-label={`Share review of ${album.title}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onShare(review, album);
          }}
          className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-background/85 text-foreground opacity-95 shadow-card backdrop-blur transition-all hover:scale-110 hover:text-primary focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Share2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function ProfilePage() {
  const { username } = Route.useParams();
  const { session } = useAuth();
  const viewerId = session?.user.id ?? null;
  const queryClient = useQueryClient();

  const profile = useQuery({
    queryKey: ["profile", username],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("username", username).maybeSingle();
      return data;
    },
  });
  const p = profile.data;
  const isMe = Boolean(viewerId && p?.id && viewerId === p.id);

  const getStatus = useServerFn(getSpotifyLinkStatus);
  const spotifyConnection = useQuery({
    queryKey: ["spotify-connection", viewerId],
    queryFn: () => getStatus(),
    enabled: SPOTIFY_BUSINESS_TIER && Boolean(viewerId && isMe),
  });

  const reviews = useQuery({
    queryKey: ["reviews", "user", p?.id, viewerId ?? "guest"],
    enabled: !!p,
    queryFn: () => userReviews(p!.id, viewerId),
  });

  const followStats = useQuery({
    queryKey: ["follow-stats", p?.id, viewerId ?? "guest"],
    enabled: !!p,
    queryFn: () => getFollowStats(p!.id, viewerId),
  });

  const [optimisticFollow, setOptimisticFollow] = useState<{ following: boolean; followersCount: number } | null>(null);
  useEffect(() => {
    setOptimisticFollow(null);
  }, [followStats.data?.isFollowing, followStats.data?.followersCount]);

  const followMutation = useMutation({
    mutationFn: async (currentlyFollowing: boolean) => {
      if (!viewerId || !p) throw new Error("Sign in to follow users.");
      return toggleFollow({
        followerId: viewerId,
        followingId: p.id,
        currentlyFollowing,
      });
    },
    onMutate: (currentlyFollowing) => {
      const nextFollowing = !currentlyFollowing;
      const baseFollowers = optimisticFollow
        ? optimisticFollow.followersCount
        : (followStats.data?.followersCount ?? 0);
      setOptimisticFollow({
        following: nextFollowing,
        followersCount: Math.max(0, baseFollowers + (nextFollowing ? 1 : -1)),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["follow-stats", p?.id] });
      await queryClient.invalidateQueries({ queryKey: ["follow-list", p?.id] });
    },
    onError: (err: Error) => {
      setOptimisticFollow(null);
      toast.error(err.message || "Could not update follow status.");
    },
  });

  const [section, setSection] = useState<"reviews" | "tiers">("reviews");
  const [tierFilter, setTierFilter] = useState<TierId | "all">("all");
  const [sortOrder, setSortOrder] = useState<"top" | "recent" | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [tierTab, setTierTab] = useState<TierId>("holy_grail");
  const [editing, setEditing] = useState(false);
  const [followDialogKind, setFollowDialogKind] = useState<"followers" | "following" | null>(null);
  const [shareData, setShareData] = useState<ShareCardData | null>(null);
  const [shareProfileOpen, setShareProfileOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("spotify");
    const reason = params.get("spotify_reason");
    if (status || reason) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("spotify");
      cleanUrl.searchParams.delete("spotify_reason");
      window.history.replaceState(window.history.state, "", cleanUrl);
    }
    if (!SPOTIFY_BUSINESS_TIER) return;
    if (status === "connected") {
      toast.success("Spotify account linked");
      queryClient.invalidateQueries({ queryKey: ["spotify-connection"] });
      queryClient.invalidateQueries({ queryKey: ["spotify-recommendations"] });
    }
    if (status === "cancelled") toast.message("Spotify linking was cancelled");
    if (status === "expired") toast.error("That Spotify link expired. Please try again.");
    if (status === "not_allowed" || status === "error") {
      toast.error(reason || "Spotify couldn't be linked. Please try again.");
    }
  }, [queryClient]);

  if (profile.isLoading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-4xl px-4 pt-8 md:px-10">
          <div className="flex items-center gap-6">
            <div className="h-20 w-20 animate-pulse rounded-full bg-card sm:h-28 sm:w-28" />
            <div className="grid flex-1 grid-cols-2 gap-4 sm:max-w-xs">
              <div className="h-12 animate-pulse rounded-lg bg-card" />
              <div className="h-12 animate-pulse rounded-lg bg-card" />
            </div>
          </div>
          <div className="mt-5 h-7 w-48 animate-pulse rounded bg-card" />
          <div className="mt-2 h-4 w-32 animate-pulse rounded bg-card" />
        </div>
      </AppShell>
    );
  }
  if (!p) {
    return (
      <AppShell>
        <div className="mx-auto max-w-4xl space-y-3 p-10">
          <p className="text-lg font-bold">User not found.</p>
          <Link to="/discover" className="inline-block text-sm font-semibold text-primary hover:underline">
            Back to Discover
          </Link>
        </div>
      </AppShell>
    );
  }

  const name = p.display_name || p.username;
  const list = reviews.data ?? [];
  const totalLikes = list.reduce((sum, r) => sum + r.likeCount, 0);
  const followersCount = optimisticFollow
    ? optimisticFollow.followersCount
    : (followStats.data?.followersCount ?? 0);
  const followingCount = followStats.data?.followingCount ?? 0;
  const isFollowing = optimisticFollow
    ? optimisticFollow.following
    : (followStats.data?.isFollowing ?? false);
  const joinedLabel =
    p.created_at && !Number.isNaN(Date.parse(p.created_at))
      ? formatDistanceToNow(new Date(p.created_at), { addSuffix: true })
      : "recently";

  // Visitors opening a shared profile see top reviews first by default; owners see recent first.
  const activeSort = sortOrder ?? (isMe ? "recent" : "top");
  const sortedList = activeSort === "top" ? sortTopReviews(list) : list;

  const normalizedSearch = searchText.trim().toLowerCase();
  const filteredReviews = sortedList.filter((r) => {
    if (tierFilter !== "all" && r.tier !== tierFilter) return false;
    if (!normalizedSearch) return true;
    const cachedAlbum = queryClient.getQueryData<Album>(["album", r.album_id]) ?? getAlbumSync(r.album_id);
    const haystack = [r.body ?? "", cachedAlbum?.title ?? "", cachedAlbum?.artist ?? ""].join(" ").toLowerCase();
    return haystack.includes(normalizedSearch);
  });

  const activeTierList = list.filter((r) => r.tier === tierTab);

  const openShare = isMe
    ? (review: ReviewRow, album: Album) => {
        setShareData({
          album,
          tier: review.tier,
          body: review.body,
          profile: { display_name: p.display_name, username: p.username, avatar_url: p.avatar_url },
        });
      }
    : undefined;

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl">
        <div className="bg-hero px-4 pb-6 pt-8 md:px-10">
          <div className="flex items-center gap-6 sm:gap-10">
            {p.avatar_url ? (
              <img src={p.avatar_url} alt={name} className="h-20 w-20 shrink-0 rounded-full object-cover shadow-card sm:h-28 sm:w-28" />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-elevated font-display text-3xl font-bold shadow-card sm:h-28 sm:w-28 sm:text-4xl">
                {name[0]?.toUpperCase()}
              </div>
            )}

            <div className="grid flex-1 grid-cols-2 gap-4 text-center sm:max-w-xs">
              <div>
                <p className="font-display text-2xl font-bold tabular-nums text-foreground sm:text-3xl">{list.length}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Reviews<br className="sm:hidden" /> Posted</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold tabular-nums text-foreground sm:text-3xl">{totalLikes}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Likes<br className="sm:hidden" /> Received</p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{name}</h1>
            <p className="text-sm text-muted-foreground">@{p.username}</p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm tabular-nums text-foreground/90">
              <Users className="h-4 w-4 text-muted-foreground" />
              <button
                type="button"
                onClick={() => setFollowDialogKind("followers")}
                className="font-semibold hover:underline"
              >
                {followersCount} <span className="font-normal text-muted-foreground">{followersCount === 1 ? "Follower" : "Followers"}</span>
              </button>
              <span className="text-muted-foreground">·</span>
              <button
                type="button"
                onClick={() => setFollowDialogKind("following")}
                className="font-semibold hover:underline"
              >
                {followingCount} <span className="font-normal text-muted-foreground">Following</span>
              </button>
            </div>

            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              <span>Joined {joinedLabel}</span>
            </p>

            {p.bio && <p className="mt-3 max-w-xl text-sm text-foreground/90">{p.bio}</p>}

            {SPOTIFY_BUSINESS_TIER && isMe && (
              <SpotifyProfileBadge
                connection={spotifyConnection.data}
                isLoading={spotifyConnection.isLoading}
              />
            )}
          </div>

          <div className="mt-5 flex max-w-xl items-center gap-2.5">
            {isMe ? (
              <button
                type="button"
                aria-expanded={editing}
                onClick={() => setEditing((v) => !v)}
                className="flex-1 cursor-pointer rounded-xl border border-border bg-elevated/70 py-2.5 text-sm font-bold text-foreground transition hover:bg-elevated"
              >
                {editing ? "Close Editor" : "Edit Profile"}
              </button>
            ) : (
              <button
                type="button"
                aria-pressed={isFollowing}
                disabled={followMutation.isPending || followStats.isLoading}
                onClick={() => {
                  if (!viewerId) {
                    toast.message("Sign in to follow users");
                    return;
                  }
                  followMutation.mutate(isFollowing);
                }}
                className={cn(
                  "inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60",
                  isFollowing
                    ? "border border-border bg-elevated/70 text-foreground hover:border-destructive/50 hover:text-destructive"
                    : "bg-primary text-primary-foreground hover:opacity-95",
                )}
              >
                {isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                <span>{isFollowing ? "Following" : "Follow"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShareProfileOpen(true)}
              aria-label={`Share @${p.username}'s profile`}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-elevated/70 px-4 py-2.5 text-sm font-bold text-foreground transition hover:bg-elevated"
            >
              <Share2 className="h-4 w-4" />
              <span>Share</span>
            </button>
          </div>

          {isMe && editing && <EditProfile profile={p} onDone={() => setEditing(false)} />}
        </div>

        {/* Primary Profile Tabs */}
        <div className="grid grid-cols-2 border-b border-border px-4 md:px-10">
          <button
            type="button"
            onClick={() => setSection("reviews")}
            aria-label="Reviews"
            className={cn(
              "flex items-center justify-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors",
              section === "reviews"
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <SquarePen className="h-4 w-4" />
            <span>Reviews</span>
          </button>
          <button
            type="button"
            onClick={() => setSection("tiers")}
            aria-label="Vibe Tiers"
            className={cn(
              "flex items-center justify-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors",
              section === "tiers"
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <LayoutGrid className="h-4 w-4" />
            <span>Vibe Tiers</span>
          </button>
        </div>

        {section === "reviews" ? (
          <div className="px-4 py-4 md:px-10">
            {/* Controls bar: Filter + Sort + View Mode + Search */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <select
                    aria-label="Filter reviews by tier"
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value as TierId | "all")}
                    className="appearance-none rounded-full border border-border bg-elevated py-1.5 pl-3.5 pr-8 text-xs font-semibold text-foreground outline-none ring-primary focus:ring-2"
                  >
                    <option value="all">All Reviews</option>
                    {TIERS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                </div>

                <div className="relative">
                  <select
                    aria-label="Sort reviews"
                    value={activeSort}
                    onChange={(e) => setSortOrder(e.target.value as "top" | "recent")}
                    className="appearance-none rounded-full border border-border bg-elevated py-1.5 pl-3.5 pr-8 text-xs font-semibold text-foreground outline-none ring-primary focus:ring-2"
                  >
                    <option value="top">Top Reviews</option>
                    <option value="recent">Recent</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                </div>

                <div className="inline-flex items-center rounded-full border border-border bg-elevated p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    aria-label="List view"
                    aria-pressed={viewMode === "list"}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors",
                      viewMode === "list" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    aria-label="Grid view"
                    aria-pressed={viewMode === "grid"}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors",
                      viewMode === "grid" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                aria-expanded={searchOpen}
                onClick={() => {
                  setSearchOpen((prev) => {
                    if (prev) setSearchText("");
                    return !prev;
                  });
                }}
                aria-label="Search reviews"
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated text-muted-foreground transition hover:text-foreground",
                  searchOpen && "border-primary text-foreground",
                )}
              >
                {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>
            </div>

            {searchOpen && (
              <div className="mt-3">
                <input
                  type="search"
                  aria-label="Filter reviews by album, artist, or note"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Filter reviews by album, artist, or note…"
                  autoFocus
                  className="w-full rounded-full border border-border bg-elevated px-4 py-2 text-sm outline-none ring-primary focus:ring-2"
                />
              </div>
            )}

            {viewMode === "list" ? (
              <div className="mt-4 space-y-3">
                {filteredReviews.map((r) => (
                  <ProfileReviewListItem key={r.id} review={r} onShare={openShare} />
                ))}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {filteredReviews.map((r) => (
                  <ReviewAlbumCard key={r.id} review={r} onShare={openShare} />
                ))}
              </div>
            )}

            {filteredReviews.length === 0 && (
              <p className="mt-8 text-center text-sm text-muted-foreground">
                {list.length === 0 ? "No reviews posted yet." : "No reviews match your filter."}
              </p>
            )}
          </div>
        ) : (
          <div className="px-4 py-4 md:px-10">
            <div className="scrollbar-none flex gap-2 overflow-x-auto pb-2">
              {TIERS.map((t) => {
                const n = list.filter((r) => r.tier === t.id).length;
                const active = tierTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTierTab(t.id)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition",
                      active
                        ? `${t.bg} border-transparent text-primary-foreground`
                        : "border-border/70 bg-elevated text-foreground hover:bg-muted",
                    )}
                  >
                    <TierGlyph tier={t.id} className={cn("h-4 w-4", active ? "text-primary-foreground" : t.text)} />
                    <span>{t.name}</span>
                    <span className="tabular-nums opacity-75">{n}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {activeTierList.map((r) => (
                <ReviewAlbumCard key={r.id} review={r} onShare={openShare} />
              ))}
            </div>

            {activeTierList.length === 0 && (
              <p className="mt-6 text-sm text-muted-foreground">Nothing in this tier yet.</p>
            )}
          </div>
        )}

        {followDialogKind && (
          <FollowListDialog
            profileId={p.id}
            profileName={name}
            kind={followDialogKind}
            open={followDialogKind !== null}
            onOpenChange={(open) => {
              if (!open) setFollowDialogKind(null);
            }}
          />
        )}

        <ShareReviewDialog open={shareData !== null} onOpenChange={(o) => { if (!o) setShareData(null); }} data={shareData} />

        <ShareProfileDialog
          open={shareProfileOpen}
          onOpenChange={setShareProfileOpen}
          profile={p}
          reviews={list}
          stats={{
            reviewsCount: list.length,
            likesCount: totalLikes,
            followersCount,
          }}
        />
      </div>
    </AppShell>
  );
}

function EditProfile({
  profile,
  onDone,
}: {
  profile: { id: string; username: string; display_name: string | null; bio: string | null; avatar_url: string | null };
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [display, setDisplay] = useState(profile.display_name ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatar, setAvatar] = useState(profile.avatar_url ?? "");
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: display.trim() || null,
          bio: bio.trim().slice(0, 160) || null,
          avatar_url: avatar.trim() || null,
        })
        .eq("id", profile.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile updated");
      qc.invalidateQueries({ queryKey: ["profile"] });
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const input = "w-full rounded-md bg-elevated px-3 py-2 text-sm outline-none ring-primary focus:ring-2";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="mt-6 grid max-w-xl gap-3 rounded-xl bg-card p-4"
    >
      <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
        <span>Display name</span>
        <input
          className={input}
          placeholder="Display name"
          value={display}
          onChange={(e) => setDisplay(e.target.value)}
          maxLength={50}
        />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
        <span>Avatar image URL</span>
        <input
          className={input}
          type="url"
          placeholder="https://…"
          value={avatar}
          onChange={(e) => setAvatar(e.target.value)}
        />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
        <span>Short bio</span>
        <textarea
          className={input}
          placeholder="Short bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={160}
          rows={2}
        />
      </label>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
        >
          Cancel
        </button>
        <button
          disabled={save.isPending}
          className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:opacity-95 disabled:opacity-50"
        >
          {save.isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

function SpotifyIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.674.466-1.027.252-2.814-1.72-6.356-2.109-10.528-1.156-.402.092-.801-.16-.893-.562-.092-.403.16-.802.562-.894 4.571-1.045 8.492-.598 11.634 1.333.353.214.466.674.252 1.027zm1.465-3.259c-.27.441-.847.58-1.288.31-3.221-1.98-8.132-2.553-11.942-1.396-.498.151-1.025-.133-1.176-.63-.151-.498.133-1.025.63-1.177 4.357-1.322 9.776-.682 13.466 1.585.441.27.58.847.31 1.308zm.126-3.41c-3.863-2.294-10.237-2.506-13.914-1.39-.593.18-1.223-.153-1.403-.746-.18-.593.153-1.223.746-1.403 4.23-1.284 11.274-1.037 15.714 1.6c.532.316.707 1.008.392 1.54-.316.533-1.008.708-1.535.399z" />
    </svg>
  );
}

function SpotifyProfileBadge({
  connection,
  isLoading,
}: {
  connection?: { connected: boolean; displayName?: string | null } | undefined;
  isLoading: boolean;
}) {
  const queryClient = useQueryClient();
  const startLink = useServerFn(startSpotifyLink);
  const disconnect = useServerFn(disconnectSpotifyLink);
  const [linking, setLinking] = useState(false);

  const removeLink = useMutation({
    mutationFn: () => disconnect(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["spotify-connection"] });
      await queryClient.invalidateQueries({ queryKey: ["spotify-recommendations"] });
      toast.success("Spotify disconnected");
    },
    onError: (err) => {
      console.error("Could not disconnect Spotify:", err);
      toast.error("Could not disconnect Spotify. Please try again.");
    },
  });

  const connect = async () => {
    setLinking(true);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : undefined;
      const { authorizationUrl } = await startLink({ data: { origin } });
      window.location.assign(authorizationUrl);
    } catch (err) {
      console.error("Could not start Spotify linking:", err);
      setLinking(false);
      const message = err instanceof Error ? err.message : "Could not start Spotify linking. Please try again.";
      toast.error(message);
    }
  };

  if (isLoading) {
    return (
      <div className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-border/40 bg-muted/40 px-3 py-1 text-xs text-muted-foreground animate-pulse">
        <SpotifyIcon className="h-3.5 w-3.5 opacity-50" />
        <span>Checking Spotify…</span>
      </div>
    );
  }

  if (connection?.connected) {
    return (
      <div className="mt-2.5 inline-flex flex-wrap items-center gap-2 rounded-full border border-spotify/30 bg-spotify/10 px-3 py-1 text-xs text-foreground backdrop-blur-sm shadow-sm">
        <span className="flex items-center gap-1.5 font-medium text-spotify">
          <SpotifyIcon className="h-3.5 w-3.5 text-spotify" />
          <span>Spotify connected</span>
        </span>
        {connection.displayName && (
          <>
            <span className="text-muted-foreground/40">•</span>
            <span className="max-w-[150px] truncate text-muted-foreground font-normal" title={connection.displayName}>
              {connection.displayName}
            </span>
          </>
        )}
        <span className="mx-0.5 h-3 w-px bg-border/60" />
        <button
          type="button"
          onClick={() => removeLink.mutate()}
          disabled={removeLink.isPending}
          className="text-[11px] font-semibold text-muted-foreground transition hover:text-destructive disabled:opacity-50"
          title="Disconnect Spotify account"
        >
          {removeLink.isPending ? "Disconnecting…" : "Disconnect"}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={connect}
        disabled={linking}
        className="group inline-flex items-center gap-2 rounded-full bg-spotify px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:scale-105 hover:opacity-95 active:scale-95 disabled:opacity-60 disabled:hover:scale-100"
      >
        <SpotifyIcon className="h-3.5 w-3.5 text-primary-foreground transition group-hover:rotate-12" />
        <span>{linking ? "Connecting to Spotify…" : "Connect Spotify"}</span>
      </button>
      <span className="text-xs text-muted-foreground hidden sm:inline">
        Sync listening rotation on Discover
      </span>
    </div>
  );
}
