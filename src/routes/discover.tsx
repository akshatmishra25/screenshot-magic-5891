import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { fetchAllTimeTopAlbums, musicSource, resolveAlbumsByIds } from "@/lib/albums";
import { recentReviews, topCommunityAlbumIds } from "@/lib/reviews";
import { useAuth } from "@/lib/auth";
import { SPOTIFY_BUSINESS_TIER } from "@/lib/feature-flags";
import { AlbumCard } from "@/components/AlbumCard";
import { ReviewCard } from "@/components/ReviewCard";
import { SearchBar } from "@/components/SearchBar";
import { AppShell, useMyProfile } from "@/components/AppShell";
import { getSpotifyListeningRecommendations } from "@/lib/spotify-link.functions";

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Discover — Lyniv" },
      { name: "description", content: "Trending albums and the latest vibe-tier reviews on Lyniv." },
      { property: "og:title", content: "Discover — Lyniv" },
      { property: "og:description", content: "Trending albums and the latest vibe-tier reviews on Lyniv." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Discover,
});

function Discover() {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id ?? null;
  const { data: profile } = useMyProfile();
  const trending = useQuery({ queryKey: ["trending"], queryFn: () => musicSource.trending() });
  const fetchRecommendations = useServerFn(getSpotifyListeningRecommendations);
  const recommendations = useQuery({
    queryKey: ["spotify-recommendations", userId],
    queryFn: () => fetchRecommendations({ data: {} }),
    enabled: SPOTIFY_BUSINESS_TIER && Boolean(userId) && !authLoading,
    staleTime: 1000 * 30,
    retry: 1,
  });
  const topAlbumsFeed = useQuery({
    queryKey: ["discover-top-albums"],
    queryFn: async () => {
      try {
        const ids = await topCommunityAlbumIds(10);
        if (ids.length > 0) {
          const albums = await resolveAlbumsByIds(ids);
          if (albums.length > 0) return { source: "community" as const, albums };
        }
      } catch {
        // Fall back to all-time Spotify catalog picks if community query fails
      }
      const albums = await fetchAllTimeTopAlbums(10);
      return { source: "all_time" as const, albums };
    },
    enabled: !SPOTIFY_BUSINESS_TIER,
    staleTime: 1000 * 60 * 10,
  });
  const reviews = useQuery({
    queryKey: ["reviews", "recent", userId ?? "guest"],
    queryFn: () => recentReviews(20, userId),
    enabled: !authLoading,
  });

  return (
    <AppShell>
      <div className="bg-hero">
        <div className="px-4 pt-8 md:px-10">
          <h1 className="mb-5 text-3xl font-bold md:text-5xl">What are you spinning?</h1>
          <form onSubmit={(e) => { e.preventDefault(); navigate({ to: "/search", search: { q } }); }}>
            <SearchBar value={q} onChange={setQ} />
          </form>
        </div>

        <section className="mt-10">
          <div className="mb-3 px-4 md:px-10">
            <h2 className="text-xl font-bold">Top Reviews</h2>
            <p className="text-sm text-muted-foreground">
              See what the community is listening to and logging right now.
            </p>
          </div>
          <div className="scrollbar-none flex gap-3 overflow-x-auto px-4 pb-2 md:px-10">
            {reviews.isLoading ? (
              [0, 1, 2].map((i) => (
                <div key={i} className="h-28 w-80 shrink-0 animate-pulse rounded-lg bg-card" />
              ))
            ) : reviews.isError ? (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <span>Could not load reviews right now.</span>
                <button
                  type="button"
                  onClick={() => reviews.refetch()}
                  className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
                >
                  Retry
                </button>
              </div>
            ) : reviews.data?.length ? (
              reviews.data.map((r) => (
                <div key={r.id} className="w-80 shrink-0"><ReviewCard review={r} /></div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No reviews yet — rate an album to start the feed.</p>
            )}
          </div>
        </section>

        {SPOTIFY_BUSINESS_TIER && userId && (
          <section className="mt-10" aria-labelledby="spotify-rotation-heading">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3 px-4 md:px-10">
              <div>
                <h2 id="spotify-rotation-heading" className="text-xl font-bold">From your Spotify rotation</h2>
                <p className="text-sm text-muted-foreground">Albums from your top and recent listening that you haven’t reviewed.</p>
              </div>
              {recommendations.data?.connected && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">Based on your listening</span>
                  <button
                    type="button"
                    onClick={() => recommendations.refetch()}
                    disabled={recommendations.isFetching}
                    className="text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                  >
                    {recommendations.isFetching ? "Refreshing…" : "Refresh"}
                  </button>
                </div>
              )}
            </div>
            {!recommendations.isLoading && !recommendations.isError && !recommendations.data?.connected && (
              <div className="mx-4 flex flex-wrap items-center justify-between gap-3 border-y border-border px-0 py-4 md:mx-10">
                <p className="text-sm text-muted-foreground">Connect Spotify to see albums you’ve been playing.</p>
                {profile && (
                  <Link to="/u/$username" params={{ username: profile.username }} className="text-sm font-bold text-primary hover:underline">
                    Connect in your profile
                  </Link>
                )}
              </div>
            )}
            {recommendations.isLoading && (
              <p className="px-4 text-sm text-muted-foreground md:px-10">Checking your listening…</p>
            )}
            {recommendations.isError && (
              <div className="flex flex-wrap items-center gap-3 px-4 md:px-10">
                <p className="text-sm text-muted-foreground">Your Spotify listening is temporarily unavailable.</p>
                <button
                  type="button"
                  onClick={() => recommendations.refetch()}
                  className="rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-muted"
                >
                  Retry
                </button>
              </div>
            )}
            {recommendations.data?.connected && recommendations.data.albums.length > 0 && (
              <div className="scrollbar-none flex gap-3 overflow-x-auto px-4 pb-2 md:px-10">
                {recommendations.data.albums.map((album) => (
                  <div key={album.id} className="w-40 shrink-0 md:w-48"><AlbumCard album={album} /></div>
                ))}
              </div>
            )}
            {recommendations.data?.connected && recommendations.data.albums.length === 0 && (
              <p className="px-4 text-sm text-muted-foreground md:px-10">
                {recommendations.data.totalFound === 0
                  ? "No recent listening found on your Spotify account yet. Play a song or album on Spotify, then click Refresh!"
                  : "You’ve reviewed everything in this listening mix."}
              </p>
            )}
          </section>
        )}

        {!SPOTIFY_BUSINESS_TIER && (
          <section className="mt-10" aria-labelledby="top-albums-heading">
            <div className="mb-3 px-4 md:px-10">
              <h2 id="top-albums-heading" className="text-xl font-bold">
                {topAlbumsFeed.data?.source === "community" ? "Top albums on Lyniv" : "Top albums of all time"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {topAlbumsFeed.data?.source === "community"
                  ? "Highest-vibing albums logged across the Lyniv community."
                  : "Essential all-time records from the Spotify catalog."}
              </p>
            </div>
            {topAlbumsFeed.isLoading ? (
              <div className="scrollbar-none flex gap-3 overflow-x-auto px-4 pb-2 md:px-10">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="w-40 shrink-0 rounded-lg bg-card p-3 md:w-48">
                    <div className="aspect-square w-full animate-pulse rounded-md bg-muted" />
                    <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-muted" />
                    <div className="mt-1.5 h-3 w-1/2 animate-pulse rounded bg-muted" />
                  </div>
                ))}
              </div>
            ) : topAlbumsFeed.isError ? (
              <div className="flex items-center gap-3 px-4 text-sm text-muted-foreground md:px-10">
                <span>Could not load top albums right now.</span>
                <button
                  type="button"
                  onClick={() => topAlbumsFeed.refetch()}
                  className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="scrollbar-none flex gap-3 overflow-x-auto px-4 pb-2 md:px-10">
                {topAlbumsFeed.data?.albums.map((album) => (
                  <div key={album.id} className="w-40 shrink-0 md:w-48"><AlbumCard album={album} /></div>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="mt-10">
          <h2 className="mb-3 px-4 text-xl font-bold md:px-10">Trending Albums</h2>
          {trending.isLoading ? (
            <div className="scrollbar-none flex gap-3 overflow-x-auto px-4 pb-2 md:px-10">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="w-40 shrink-0 rounded-lg bg-card p-3 md:w-48">
                  <div className="aspect-square w-full animate-pulse rounded-md bg-muted" />
                  <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-muted" />
                  <div className="mt-1.5 h-3 w-1/2 animate-pulse rounded bg-muted" />
                </div>
              ))}
            </div>
          ) : trending.isError ? (
            <div className="flex items-center gap-3 px-4 text-sm text-muted-foreground md:px-10">
              <span>Could not load trending albums right now.</span>
              <button
                type="button"
                onClick={() => trending.refetch()}
                className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="scrollbar-none flex gap-3 overflow-x-auto px-4 pb-2 md:px-10">
              {trending.data?.map((a) => (
                <div key={a.id} className="w-40 shrink-0 md:w-48"><AlbumCard album={a} /></div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
