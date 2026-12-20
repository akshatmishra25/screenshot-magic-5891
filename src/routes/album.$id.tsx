import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { musicSource } from "@/lib/albums";
import { albumReviews } from "@/lib/reviews";
import { TIERS, type TierId } from "@/lib/tiers";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { AlbumCover } from "@/components/AlbumCover";
import { ReviewCard } from "@/components/ReviewCard";
import { AppShell, LynivMark } from "@/components/AppShell";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ShareReviewDialog } from "@/components/ShareReviewDialog";
import type { ShareCardData } from "@/lib/share-card";

export const Route = createFileRoute("/album/$id")({
  head: () => ({
    meta: [
      { title: "Album — Lyniv" },
      { name: "description", content: "Tracklist, vibe tiers and reviews for this album on Lyniv." },
      { property: "og:title", content: "Album — Lyniv" },
      { property: "og:description", content: "Tracklist, vibe tiers and reviews for this album on Lyniv." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AlbumPage,
});

function AlbumPage() {
  const { id } = Route.useParams();
  const { session } = useAuth();
  const viewerId = session?.user.id ?? null;
  const [shareData, setShareData] = useState<ShareCardData | null>(null);
  const album = useQuery({ queryKey: ["album", id], queryFn: () => musicSource.getAlbum(id) });
  const reviews = useQuery({
    queryKey: ["reviews", "album", id, viewerId ?? "guest"],
    queryFn: () => albumReviews(id, viewerId),
  });

  if (album.isLoading) {
    return (
      <AppShell>
        <div className="px-4 pb-8 pt-10 md:px-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-end">
            <div className="mx-auto aspect-square w-56 shrink-0 animate-pulse rounded-md bg-card md:mx-0 md:w-64" />
            <div className="min-w-0 flex-1 space-y-3">
              <div className="h-3 w-28 animate-pulse rounded bg-card" />
              <div className="h-12 w-72 max-w-full animate-pulse rounded bg-card" />
              <div className="h-4 w-44 animate-pulse rounded bg-card" />
            </div>
          </div>
        </div>
      </AppShell>
    );
  }
  if (album.isError) {
    return (
      <AppShell>
        <div className="p-10 space-y-3">
          <p className="text-sm text-muted-foreground">Could not load this album right now.</p>
          <button
            type="button"
            onClick={() => album.refetch()}
            className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:opacity-90"
          >
            Try again
          </button>
        </div>
      </AppShell>
    );
  }
  const a = album.data;
  if (!a) return (
    <AppShell>
      <div className="p-10 space-y-2">
        <p>Album not found.</p>
        <Link to="/search" className="inline-block text-sm font-semibold text-primary hover:underline">Back to search</Link>
      </div>
    </AppShell>
  );

  const counts = TIERS.map((t) => ({ ...t, n: reviews.data?.filter((r) => r.tier === t.id).length ?? 0 }));
  const total = reviews.data?.length ?? 0;

  return (
    <AppShell>
      <div className="min-w-0 overflow-x-clip">
        <div className="relative overflow-hidden" style={{ background: `linear-gradient(180deg, oklch(0.4 0.12 ${a.hues[0]}), transparent)` }}>
          <div className="flex flex-col gap-6 px-4 pb-8 pt-10 md:flex-row md:items-end md:px-10">
            <div className="mx-auto w-56 shrink-0 shadow-card md:mx-0 md:w-64"><AlbumCover album={a} large priority /></div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-widest">{a.genre} · Album</p>
              <h1 className="mt-2 break-words text-4xl font-bold md:text-6xl">{a.title}</h1>
              <p className="mt-3 text-sm tabular-nums"><span className="font-bold">{a.artist}</span> · {a.year} · {a.tracks.length} songs</p>
            </div>
          </div>
        </div>

        <div className="grid min-w-0 gap-10 px-4 md:px-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="order-2 min-w-0 lg:order-1">
            <h2 className="mb-3 text-xl font-bold">Tracklist</h2>
            <ol className="min-w-0">
              {a.tracks.map((t, i) => (
                <li key={`${i}-${t}`} className="flex min-w-0 items-baseline gap-4 rounded-md px-3 py-2 text-sm transition-colors hover:bg-card">
                  <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 break-words leading-snug">{t}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="order-1 min-w-0 space-y-6 lg:order-2">
            <VoteWidget albumId={a.id} />
            {total > 0 && (
              <div className="rounded-xl bg-card p-4">
                <p className="mb-3 text-sm font-bold tabular-nums">Community vibe · {total} {total === 1 ? "rating" : "ratings"}</p>
                <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                  {counts.map((c) => <div key={c.id} className={c.bg} style={{ width: `${(c.n / total) * 100}%` }} />)}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs tabular-nums">
                  {counts.map((c) => <span key={c.id} className={c.text}>{c.emoji} {c.name}: {c.n}</span>)}
                </div>
              </div>
            )}
          </div>
        </div>

        <section className="mt-10 px-4 md:px-10">
          <h2 className="mb-3 text-xl font-bold">Reviews</h2>
          {reviews.isLoading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-lg bg-card" />
              ))}
            </div>
          ) : reviews.isError ? (
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span>Could not load reviews right now.</span>
              <button
                type="button"
                onClick={() => reviews.refetch()}
                className="font-semibold text-primary hover:underline"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              <div className="grid min-w-0 gap-3 md:grid-cols-2 [&>*]:min-w-0">
                {reviews.data?.map((r) => (
                  <ReviewCard
                    key={r.id}
                    review={r}
                    showAlbum={false}
                    onShare={() => {
                      if (!r.profiles) return;
                      setShareData({ album: a, tier: r.tier, body: r.body, profile: r.profiles });
                    }}
                  />
                ))}
              </div>
              {total === 0 && <p className="text-sm text-muted-foreground">No reviews yet. Be the first.</p>}
            </>
          )}
        </section>
        <ShareReviewDialog
          open={shareData !== null}
          onOpenChange={(open) => { if (!open) setShareData(null); }}
          data={shareData}
        />
      </div>
    </AppShell>
  );
}

function SignInModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-w-sm rounded-2xl border-border bg-card p-8 text-center shadow-card">
        <DialogHeader className="items-center text-center">
          <LynivMark className="mx-auto h-12 w-12" />
          <DialogTitle className="mt-3 font-display text-xl font-bold">Sign in to rate this album</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Create a free account to log your vibe and write reviews.
          </DialogDescription>
        </DialogHeader>
        <Link to="/auth" className="mt-4 block rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground transition hover:scale-[1.02]">
          Sign in or sign up
        </Link>
        <button type="button" onClick={onClose} className="mt-1 text-sm text-muted-foreground hover:text-foreground">
          Keep browsing
        </button>
      </DialogContent>
    </Dialog>
  );
}

function VoteWidget({ albumId }: { albumId: string }) {
  const { session, loading } = useAuth();
  const uid = session?.user.id;
  const qc = useQueryClient();
  const [showAuth, setShowAuth] = useState(false);
  const mine = useQuery({
    queryKey: ["myReview", albumId, uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("reviews").select("*").eq("album_id", albumId).eq("user_id", uid!).maybeSingle();
      return data;
    },
  });
  const [tier, setTier] = useState<TierId | null>(null);
  const [body, setBody] = useState("");
  useEffect(() => {
    if (mine.data) { setTier(mine.data.tier); setBody(mine.data.body ?? ""); }
  }, [mine.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!tier || !uid) throw new Error("Pick a tier first");
      const { error } = await supabase.from("reviews").upsert(
        { user_id: uid, album_id: albumId, tier, body: body.trim() || null, updated_at: new Date().toISOString() },
        { onConflict: "user_id,album_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Vibe logged");
      qc.invalidateQueries({ queryKey: ["reviews"] });
      qc.invalidateQueries({ queryKey: ["myReview", albumId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const guest = !loading && !uid;
  const guard = () => { if (guest) { setShowAuth(true); return true; } return false; };

  return (
    <div className="rounded-xl bg-card p-4">
      <p className="mb-3 font-display text-lg font-bold">{mine.data ? "Your vibe" : "Drop it in a tier"}</p>
      <div className="grid grid-cols-2 gap-2">
        {TIERS.map((t) => {
          const Icon = t.icon;
          const on = tier === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              onClick={() => { if (!guard()) setTier(t.id); }}
              className={cn(
                "flex flex-col items-start gap-1 rounded-lg border-2 p-3 text-left transition-all hover:scale-[1.02]",
                on ? `${t.border} ${t.soft}` : "border-transparent bg-elevated",
              )}
            >
              <Icon className={cn("h-5 w-5", t.text)} />
              <span className="text-sm font-bold">{t.emoji} {t.name}</span>
              <span className="text-[11px] leading-tight text-muted-foreground">{t.blurb}</span>
            </button>
          );
        })}
      </div>
      <div className="relative mt-3">
        <textarea
          aria-label="Write your review"
          value={body}
          maxLength={280}
          onChange={(e) => setBody(e.target.value)}
          onFocus={guard}
          readOnly={guest}
          placeholder="Say it in a tweet…"
          rows={3}
          className="w-full resize-none rounded-lg bg-elevated p-3 pb-7 text-sm outline-none ring-primary focus:ring-2"
        />
        <span className="pointer-events-none absolute bottom-3 right-3 text-[10px] tabular-nums text-muted-foreground">{body.length}/280</span>
      </div>
      <button
        type="button"
        onClick={() => { if (!guard()) save.mutate(); }}
        disabled={(!guest && !tier) || save.isPending}
        className="mt-3 w-full rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground transition hover:scale-[1.02] disabled:opacity-40"
      >
        {save.isPending ? "Saving…" : mine.data ? "Update review" : "Log it"}
      </button>
      <SignInModal open={showAuth} onClose={() => setShowAuth(false)} />
    </div>
  );
}
