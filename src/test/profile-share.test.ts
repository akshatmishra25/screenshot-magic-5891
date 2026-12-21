import { describe, expect, it } from "vitest";

import { getAlbumSync } from "@/lib/albums";
import { selectTopProfileReviews, type ReviewRow } from "@/lib/reviews";
import { buildProfileShareCaption } from "@/lib/share-card";

function makeReview(overrides: Partial<ReviewRow> & { id: string }): ReviewRow {
  return {
    user_id: "user-1",
    album_id: "currents",
    tier: "active_rotation",
    body: null,
    created_at: "2026-12-16T00:00:00Z",
    profiles: { username: "akshat", display_name: "Akshat", avatar_url: null },
    likeCount: 0,
    likedByMe: false,
    commentCount: 0,
    ...overrides,
  };
}

describe("selectTopProfileReviews", () => {
  it("ranks by likes first, then written body, tier weight, and recency", () => {
    const reviews = [
      makeReview({ id: "bare-new", tier: "holy_grail", likeCount: 2, body: null, created_at: "2026-12-16T10:00:00Z" }),
      makeReview({ id: "written-most-liked", tier: "lofi_beats", likeCount: 5, body: "Night drive classic." }),
      makeReview({ id: "written-tied", tier: "holy_grail", likeCount: 2, body: "All-timer.", created_at: "2026-12-15T10:00:00Z" }),
      makeReview({ id: "low", tier: "sonic_pollution", likeCount: 0, body: "Not for me" }),
    ];

    const top = selectTopProfileReviews(reviews, 3);

    expect(top.map((r) => r.id)).toEqual([
      "written-most-liked",
      "written-tied",
      "bare-new",
    ]);
  });
});

describe("buildProfileShareCaption", () => {
  it("includes display name, handle, top reviews, and profile URL once when provided", () => {
    const currents = getAlbumSync("currents")!;
    const igor = getAlbumSync("igor")!;
    const cardData = {
      profile: { username: "akshat", display_name: "Akshat Mishra", avatar_url: null, bio: null },
      stats: { reviewsCount: 2, likesCount: 7, followersCount: 4 },
      topReviews: [
        { album: currents, tier: "holy_grail" as const, body: "Zero skips.", likeCount: 5 },
        { album: igor, tier: "active_rotation" as const, body: null, likeCount: 2 },
      ],
    };

    const withoutUrl = buildProfileShareCaption(cardData);
    expect(withoutUrl).toContain("Akshat Mishra (@akshat)");
    expect(withoutUrl).toContain("Currents — Tame Impala");
    expect(withoutUrl).toContain("IGOR — Tyler, The Creator");
    expect(withoutUrl).not.toContain("https://lyniv.vercel.app");

    const url = "https://lyniv.vercel.app/u/akshat";
    const withUrl = buildProfileShareCaption(cardData, url);
    expect(withUrl.split(url)).toHaveLength(2);
  });
});
