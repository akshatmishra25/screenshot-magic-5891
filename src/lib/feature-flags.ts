/**
 * Global toggle for Spotify Business Tier features (Spotify OAuth sign-in,
 * profile linking, and personalized listening rotation).
 *
 * Keep `false` while on Spotify's Personal Tier so Spotify is used strictly for
 * public catalog search and album metadata. Flip to `true` (or set
 * `VITE_SPOTIFY_BUSINESS_TIER=true` / `SPOTIFY_BUSINESS_TIER=true`) once
 * Business Tier access is approved.
 */
export const SPOTIFY_BUSINESS_TIER: boolean = (() => {
  const clientFlag =
    typeof import.meta !== "undefined" && import.meta.env
      ? import.meta.env["VITE_SPOTIFY_BUSINESS_TIER"]
      : undefined;
  const serverFlag =
    typeof process !== "undefined" && process.env
      ? process.env["SPOTIFY_BUSINESS_TIER"]
      : undefined;
  return clientFlag === "true" || serverFlag === "true";
})();
