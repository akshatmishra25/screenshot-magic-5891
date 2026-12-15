import { googleOAuthProvider } from "./google";
import { spotifyOAuthProvider } from "./spotify";
import type { OAuthProviderConfig } from "./types";

/**
 * Registry of OAuth sign-in providers.
 * Spotify stays disabled in the UI until `SPOTIFY_BUSINESS_TIER` is enabled.
 */
export const OAUTH_PROVIDERS: readonly OAuthProviderConfig[] = [
  googleOAuthProvider,
  spotifyOAuthProvider,
];

export function getEnabledOAuthProviders(): OAuthProviderConfig[] {
  return OAUTH_PROVIDERS.filter((provider) => provider.enabled);
}

export type { OAuthProviderConfig, OAuthProviderId, OAuthSignInContext } from "./types";
