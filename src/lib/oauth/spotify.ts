import { SPOTIFY_BUSINESS_TIER } from "@/lib/feature-flags";
import type { OAuthProviderConfig } from "./types";

export const spotifyOAuthProvider: OAuthProviderConfig = {
  id: "spotify",
  label: "Continue with Spotify",
  buttonClassName: "bg-spotify text-primary-foreground",
  enabled: SPOTIFY_BUSINESS_TIER,
  async startSignIn({ origin, startSpotifyLogin }) {
    const payload: { origin?: string } = origin ? { origin } : {};
    const { authorizationUrl } = await startSpotifyLogin({ data: payload });
    window.location.assign(authorizationUrl);
  },
};
