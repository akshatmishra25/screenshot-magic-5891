import { useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Download, Link2, Loader2, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getAlbumSync, musicSource, type Album } from "@/lib/albums";
import { selectTopProfileReviews, type ReviewRow } from "@/lib/reviews";
import {
  buildProfileShareCaption,
  downloadBlob,
  profileShareCardToBlob,
  type ProfileShareCardData,
} from "@/lib/share-card";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
    bio: string | null;
  };
  reviews: ReviewRow[];
  stats: {
    reviewsCount: number;
    likesCount: number;
    followersCount: number;
  };
};

export function ShareProfileDialog({ open, onOpenChange, profile, reviews, stats }: Props) {
  const queryClient = useQueryClient();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cardData, setCardData] = useState<ProfileShareCardData | null>(null);
  const [rendering, setRendering] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const topReviews = useMemo(() => selectTopProfileReviews(reviews, 3), [reviews]);

  const profileUrl = useMemo(() => {
    const path = `/u/${encodeURIComponent(profile.username)}`;
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
  }, [profile.username]);

  useEffect(() => {
    if (!open) {
      setCopiedLink(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setRendering(true);
    setPreviewUrl(null);

    (async () => {
      const resolvedTop = await Promise.all(
        topReviews.map(async (review) => {
          const cached = queryClient.getQueryData<Album>(["album", review.album_id]);
          let album: Album | null = cached ?? null;
          if (!album) {
            try {
              album = await musicSource.getAlbum(review.album_id);
            } catch {
              album = null;
            }
          }
          if (!album) {
            album = getAlbumSync(review.album_id) ?? {
              id: review.album_id,
              title: "Album",
              artist: "Artist",
              year: new Date(review.created_at).getFullYear(),
              genre: "Pop",
              hues: [150, 290],
              tracks: [],
            };
          }
          return {
            album,
            tier: review.tier,
            body: review.body,
            likeCount: review.likeCount,
          };
        }),
      );

      if (cancelled) return;

      const data: ProfileShareCardData = {
        profile: {
          username: profile.username,
          display_name: profile.display_name,
          avatar_url: profile.avatar_url,
          bio: profile.bio,
        },
        stats,
        topReviews: resolvedTop,
      };
      setCardData(data);

      const blob = await profileShareCardToBlob(data);
      if (cancelled) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      }
      setRendering(false);
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      else {
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
      }
    };
  }, [open, profile.avatar_url, profile.bio, profile.display_name, profile.username, queryClient, stats, topReviews]);

  const safeUsername = profile.username.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "profile";
  const displayName = profile.display_name || profile.username;
  const shareText = cardData
    ? buildProfileShareCaption(cardData)
    : `Check out ${displayName} (@${profile.username}) on Lyniv`;
  const caption = cardData
    ? buildProfileShareCaption(cardData, profileUrl)
    : `${shareText}\n${profileUrl}`;

  const download = async () => {
    if (!cardData) return;
    const blob = await profileShareCardToBlob(cardData);
    if (!blob) {
      toast.error("Couldn't create the image. Please try again.");
      return;
    }
    downloadBlob(blob, `lyniv-${safeUsername}-profile.png`);
  };

  const share = async () => {
    const nav = navigator as Navigator & {
      canShare?: (d: { files?: File[]; url?: string; text?: string; title?: string }) => boolean;
      share?: (d: { files?: File[]; url?: string; text?: string; title?: string }) => Promise<void>;
    };

    const blob = cardData ? await profileShareCardToBlob(cardData) : null;
    const file = blob ? new File([blob], `lyniv-${safeUsername}-profile.png`, { type: "image/png" }) : null;

    if (nav.share) {
      try {
        if (file && nav.canShare?.({ files: [file] })) {
          await nav.share({
            files: [file],
            title: `${displayName} (@${profile.username}) on Lyniv`,
            text: shareText,
            url: profileUrl,
          });
          return;
        }
        await nav.share({
          title: `${displayName} (@${profile.username}) on Lyniv`,
          text: shareText,
          url: profileUrl,
        });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }

    if (blob) {
      downloadBlob(blob, `lyniv-${safeUsername}-profile.png`);
      toast("Image saved — attach it with your profile link");
    } else {
      await copyLink();
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopiedLink(true);
      toast.success("Profile link copied");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Couldn't copy profile link");
    }
  };

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      toast.success("Profile summary copied");
    } catch {
      toast.error("Couldn't copy profile summary");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl bg-card">
        <DialogHeader>
          <DialogTitle className="font-display">Share profile</DialogTitle>
          <DialogDescription>
            Share {displayName}&apos;s profile card featuring their top reviews on Lyniv.
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-center">
          {rendering ? (
            <div className="flex aspect-square w-80 max-w-full items-center justify-center rounded-xl bg-elevated">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt={`Share card preview for ${displayName}`}
              className="w-80 max-w-full rounded-xl shadow-card"
            />
          ) : (
            <div className="flex aspect-square w-80 max-w-full items-center justify-center rounded-xl bg-elevated text-sm text-muted-foreground">
              Preview unavailable — you can still copy the profile link.
            </div>
          )}
        </div>

        <div className="grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={share}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-bold text-primary-foreground transition hover:scale-[1.02]"
            >
              <Share2 className="h-4 w-4" /> Share
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-elevated py-2.5 text-sm font-bold text-foreground transition hover:scale-[1.02]"
            >
              {copiedLink ? <Check className="h-4 w-4 text-primary" /> : <Link2 className="h-4 w-4" />}
              <span>{copiedLink ? "Copied link" : "Copy link"}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={download}
              disabled={!cardData}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border py-2.5 text-sm font-bold text-muted-foreground transition hover:text-foreground disabled:opacity-40"
            >
              <Download className="h-4 w-4" /> Save image
            </button>
            <button
              type="button"
              onClick={copyCaption}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border py-2.5 text-sm font-bold text-muted-foreground transition hover:text-foreground"
            >
              <Copy className="h-4 w-4" /> Copy text
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
