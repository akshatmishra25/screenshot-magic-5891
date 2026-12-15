import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SPOTIFY_BUSINESS_TIER } from "@/lib/feature-flags";
import { resolveRequestOrigin } from "@/lib/server-origin";
import {
  beginSpotifyAuthorization,
  beginSpotifyLogin,
  consumeSpotifyLoginTicket,
  disconnectSpotifyAccount,
  getSpotifyConnectionStatus,
  getUnreviewedSpotifyAlbums,
} from "@/lib/spotify-link.server";

function requireSpotifyBusinessTier(): void {
  if (!SPOTIFY_BUSINESS_TIER) {
    throw new Error("Spotify personal features are currently disabled.");
  }
}

function validateOriginInput(input: unknown): { origin?: string } {
  if (input && typeof input === "object" && "origin" in input && typeof (input as { origin?: unknown }).origin === "string") {
    return { origin: (input as { origin: string }).origin };
  }
  return {};
}

function getSpotifyEncryptionKey(clientSecret?: string): string | undefined {
  return (
    process.env["SPOTIFY_TOKEN_ENCRYPTION_KEY"] ||
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    clientSecret
  );
}

export const startSpotifyLogin = createServerFn({ method: "POST" })
  .validator(validateOriginInput)
  .handler(async ({ data }) => {
    requireSpotifyBusinessTier();
    const clientId = process.env["SPOTIFY_CLIENT_ID"];
    if (!clientId) throw new Error("Spotify is not configured. Missing SPOTIFY_CLIENT_ID.");
    const request = getRequest();
    const origin = resolveRequestOrigin(request, data?.origin);
    return beginSpotifyLogin(origin, clientId);
  });

export const completeSpotifyLogin = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ ticket: z.string().min(1) }).parse(input))
  .handler(async ({ data }) => {
    requireSpotifyBusinessTier();
    const clientSecret = process.env["SPOTIFY_CLIENT_SECRET"];
    const tokenEncryptionKey = getSpotifyEncryptionKey(clientSecret);
    if (!tokenEncryptionKey) {
      throw new Error("Spotify sign-in is not configured");
    }
    return consumeSpotifyLoginTicket(data.ticket, tokenEncryptionKey);
  });

export const startSpotifyLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(validateOriginInput)
  .handler(async ({ data, context }) => {
    requireSpotifyBusinessTier();
    const clientId = process.env["SPOTIFY_CLIENT_ID"];
    if (!clientId) throw new Error("Spotify is not configured. Missing SPOTIFY_CLIENT_ID.");
    const request = getRequest();
    const origin = resolveRequestOrigin(request, data?.origin);
    return beginSpotifyAuthorization(context.userId, origin, clientId);
  });

export const getSpotifyLinkStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!SPOTIFY_BUSINESS_TIER) {
      return { connected: false, displayName: null, connectedAt: null };
    }
    return getSpotifyConnectionStatus(context.userId);
  });

export const disconnectSpotifyLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    requireSpotifyBusinessTier();
    await disconnectSpotifyAccount(context.userId);
    return { disconnected: true };
  });

export const getSpotifyListeningRecommendations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ refresh: z.boolean().optional() }).parse(input ?? {}))
  .handler(async ({ context }) => {
    if (!SPOTIFY_BUSINESS_TIER) {
      return { connected: false, albums: [], totalFound: 0 };
    }
    const clientId = process.env["SPOTIFY_CLIENT_ID"];
    const clientSecret = process.env["SPOTIFY_CLIENT_SECRET"];
    const tokenEncryptionKey = getSpotifyEncryptionKey(clientSecret);
    if (!clientId || !clientSecret || !tokenEncryptionKey) {
      throw new Error("Spotify recommendations are not configured");
    }
    return getUnreviewedSpotifyAlbums({
      userId: context.userId,
      clientId,
      clientSecret,
      tokenEncryptionKey,
    });
  });