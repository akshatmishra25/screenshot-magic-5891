import { describe, expect, it } from "vitest";

import { SPOTIFY_BUSINESS_TIER } from "@/lib/feature-flags";
import { getEnabledOAuthProviders, OAUTH_PROVIDERS } from "@/lib/oauth";

describe("OAuth providers registry", () => {
  it("registers both Google and Spotify providers", () => {
    expect(OAUTH_PROVIDERS.map((p) => p.id)).toEqual(["google", "spotify"]);
  });

  it("exposes only Google in the UI while Spotify Business Tier is disabled", () => {
    expect(SPOTIFY_BUSINESS_TIER).toBe(false);
    expect(getEnabledOAuthProviders().map((p) => p.id)).toEqual(["google"]);
  });
});
