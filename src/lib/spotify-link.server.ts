type SpotifyTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
};

type SpotifyAlbumDto = {
  id: string;
  title: string;
  artist: string;
  year: number;
  genre: "Pop";
  coverUrl: string;
  hues: [number, number];
  tracks: string[];
};

type OAuthFlowType = "link" | "login";

type OAuthState = {
  user_id: string | null;
  flow_type: string;
  code_verifier: string;
  redirect_uri: string;
  expires_at: string;
};

type SpotifyMeProfile = {
  id?: unknown;
  display_name?: unknown;
  email?: unknown;
  images?: Array<{ url?: unknown }>;
};

type SpotifyTokenResponse = {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
  token_type?: unknown;
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64UrlToBase64(base64url: string): string {
  let base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) {
    base64 += "=";
  }
  return base64;
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64UrlToBase64(value));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function base64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function digestBase64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return base64Url(new Uint8Array(digest));
}

async function encryptionKey(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encryptSecretText(plaintext: string, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(secret);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  return `v1.${base64Url(iv)}.${base64Url(new Uint8Array(encrypted))}`;
}

async function decryptSecretText(value: string, secret: string): Promise<string> {
  const [version, encodedIv, encodedCiphertext] = value.split(".");
  if (version !== "v1" || !encodedIv || !encodedCiphertext) throw new Error("Stored Spotify connection is invalid");
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(encodedIv) },
    await encryptionKey(secret),
    base64ToBytes(encodedCiphertext),
  );
  return new TextDecoder().decode(decrypted);
}

export async function encryptSpotifyTokens(tokens: SpotifyTokens, secret: string): Promise<string> {
  return encryptSecretText(JSON.stringify(tokens), secret);
}

export async function decryptSpotifyTokens(value: string, secret: string): Promise<SpotifyTokens> {
  const parsed: unknown = JSON.parse(await decryptSecretText(value, secret));
  if (
    parsed === null ||
    typeof parsed !== "object" ||
    typeof (parsed as SpotifyTokens).accessToken !== "string" ||
    typeof (parsed as SpotifyTokens).refreshToken !== "string"
  ) {
    throw new Error("Stored Spotify connection is invalid");
  }
  return parsed as SpotifyTokens;
}

const SPOTIFY_SCOPES = "user-read-email user-top-read user-read-recently-played user-library-read user-read-private";

async function startSpotifyOAuth(input: {
  userId: string | null;
  flowType: OAuthFlowType;
  origin: string;
  clientId: string;
}): Promise<{ authorizationUrl: string }> {
  const parsedOrigin = new URL(input.origin);
  if (
    (parsedOrigin.protocol !== "https:" && parsedOrigin.hostname !== "localhost" && parsedOrigin.hostname !== "127.0.0.1") ||
    parsedOrigin.username ||
    parsedOrigin.password
  ) {
    throw new Error("Spotify sign-in must start from this secure Lyniv page");
  }

  const state = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const redirectUri = new URL("/api/public/spotify-callback", parsedOrigin).toString();
  const stateHash = await digestBase64Url(state);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("spotify_oauth_states").delete().lt("expires_at", new Date().toISOString());
  const { error } = await supabaseAdmin.from("spotify_oauth_states").insert({
    state_hash: stateHash,
    user_id: input.userId,
    flow_type: input.flowType,
    code_verifier: verifier,
    redirect_uri: redirectUri,
    expires_at: expiresAt,
  });
  if (error) {
    console.error(`Could not start Spotify ${input.flowType}, database error:`, error);
    throw new Error(`Could not start Spotify ${input.flowType}: ${error.message}`);
  }

  const challenge = await digestBase64Url(verifier);
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: input.clientId,
    redirect_uri: redirectUri,
    scope: SPOTIFY_SCOPES,
    state,
    code_challenge_method: "S256",
    code_challenge: challenge,
    show_dialog: "false",
  }).toString();

  return { authorizationUrl: url.toString() };
}

export async function beginSpotifyAuthorization(
  userId: string,
  origin: string,
  clientId: string,
): Promise<{ authorizationUrl: string }> {
  return startSpotifyOAuth({ userId, flowType: "link", origin, clientId });
}

export async function beginSpotifyLogin(
  origin: string,
  clientId: string,
): Promise<{ authorizationUrl: string }> {
  return startSpotifyOAuth({ userId: null, flowType: "login", origin, clientId });
}

function buildCallbackRedirect(redirectUri: string, pathname: string, params: Record<string, string>): string {
  const callback = new URL(redirectUri);
  callback.pathname = pathname;
  callback.search = new URLSearchParams(params).toString();
  callback.hash = "";
  return callback.toString();
}

class SpotifyAuthError extends Error {
  readonly code: "not_allowed" | "error";
  readonly reason: string;

  constructor(code: "not_allowed" | "error", reason: string, logDetail?: string) {
    super(logDetail ?? reason);
    this.code = code;
    this.reason = reason.slice(0, 200);
  }
}

function oauthFailureRedirect(
  oauthState: OAuthState,
  username: string | null,
  status: string,
  reason?: string,
): string {
  const pathname =
    oauthState.flow_type === "login"
      ? "/auth"
      : username
        ? `/u/${encodeURIComponent(username)}`
        : "/discover";
  const params: Record<string, string> = { spotify: status };
  if (reason) params["spotify_reason"] = reason.slice(0, 200);
  return buildCallbackRedirect(oauthState.redirect_uri, pathname, params);
}

async function getProfileUsername(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("profiles").select("username").eq("id", userId).maybeSingle();
  return data?.username ?? null;
}

async function exchangeSpotifyCode(input: {
  code: string;
  redirectUri: string;
  codeVerifier: string;
  clientId: string;
  clientSecret: string;
}): Promise<SpotifyTokens> {
  const tokenResponse = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${input.clientId}:${input.clientSecret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: input.code,
      redirect_uri: input.redirectUri,
      code_verifier: input.codeVerifier,
    }),
  });
  if (!tokenResponse.ok) {
    const errBody = await tokenResponse.text();
    let detail = "";
    try {
      const parsed = JSON.parse(errBody) as { error?: string; error_description?: string };
      detail = parsed.error_description || parsed.error || "";
    } catch {
      detail = "";
    }
    throw new SpotifyAuthError(
      "error",
      `Spotify token exchange failed (${tokenResponse.status}${detail ? `: ${detail}` : ""})`,
      `Spotify token exchange failed (${tokenResponse.status}): ${errBody}`,
    );
  }

  const tokenPayload = (await tokenResponse.json()) as SpotifyTokenResponse;
  if (
    typeof tokenPayload.access_token !== "string" ||
    typeof tokenPayload.refresh_token !== "string" ||
    typeof tokenPayload.expires_in !== "number"
  ) {
    throw new SpotifyAuthError("error", "Spotify token response missing required tokens");
  }

  return {
    accessToken: tokenPayload.access_token,
    refreshToken: tokenPayload.refresh_token,
    expiresIn: tokenPayload.expires_in,
    tokenType: typeof tokenPayload.token_type === "string" ? tokenPayload.token_type : "Bearer",
  };
}

async function fetchSpotifyProfile(accessToken: string): Promise<{
  id: string;
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
}> {
  const meResponse = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!meResponse.ok) {
    const errBody = await meResponse.text();
    if (meResponse.status === 403) {
      throw new SpotifyAuthError(
        "not_allowed",
        "Spotify returned 403: this Spotify email may not match User Management in Spotify Dashboard, or needs a fresh login.",
        `Spotify /v1/me failed (403): ${errBody}`,
      );
    }
    throw new SpotifyAuthError(
      "error",
      `Spotify profile check failed (HTTP ${meResponse.status})`,
      `Spotify /v1/me failed (${meResponse.status}): ${errBody}`,
    );
  }
  const profile = (await meResponse.json()) as SpotifyMeProfile;
  if (typeof profile.id !== "string") {
    throw new SpotifyAuthError("error", "Spotify profile missing id");
  }
  const firstImage = Array.isArray(profile.images) ? profile.images.find((img) => typeof img?.url === "string") : null;
  return {
    id: profile.id,
    displayName: typeof profile.display_name === "string" && profile.display_name.trim() ? profile.display_name.trim() : null,
    email: typeof profile.email === "string" && profile.email.trim() ? profile.email.trim().toLowerCase() : null,
    avatarUrl: typeof firstImage?.url === "string" ? firstImage.url : null,
  };
}

async function resolveSpotifyLoginUser(profile: {
  id: string;
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
}): Promise<{ userId: string; tokenHash: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // 1. If this Spotify account is already linked to a Lyniv user, sign into that account.
  const { data: existingConn } = await supabaseAdmin
    .from("spotify_connections")
    .select("user_id")
    .eq("spotify_user_id", profile.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingConn?.user_id) {
    const { data: existingUserData } = await supabaseAdmin.auth.admin.getUserById(existingConn.user_id);
    const existingEmail = existingUserData?.user?.email;
    if (existingEmail) {
      const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
        type: "magiclink",
        email: existingEmail,
      });
      if (!linkError && linkData?.user?.id && linkData?.properties?.hashed_token) {
        return { userId: linkData.user.id, tokenHash: linkData.properties.hashed_token };
      }
    }
  }

  // 2. Otherwise match existing account by email or create a new user (triggering profile creation).
  const safeSpotifySlug = profile.id.toLowerCase().replace(/[^a-z0-9_-]/g, "") || "user";
  const targetEmail = profile.email ?? `spotify_${safeSpotifySlug}@spotify-auth.lyniv.app`;

  const { error: createError } = await supabaseAdmin.auth.admin.createUser({
    email: targetEmail,
    email_confirm: true,
    user_metadata: {
      ...(profile.displayName ? { full_name: profile.displayName } : {}),
      ...(profile.avatarUrl ? { avatar_url: profile.avatarUrl } : {}),
      spotify_user_id: profile.id,
    },
  });
  if (createError) {
    // Email already exists (normal case when matching an existing Lyniv user by email);
    // generateLink below will verify and return the existing user if valid.
    console.info("createUser during Spotify login skipped/errored:", createError.message);
  }

  const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
    type: "magiclink",
    email: targetEmail,
  });
  if (linkError || !linkData?.user?.id || !linkData?.properties?.hashed_token) {
    throw new Error(`Could not issue login link for Spotify user: ${linkError?.message ?? "missing token"}`);
  }

  return { userId: linkData.user.id, tokenHash: linkData.properties.hashed_token };
}

async function createSpotifyLoginTicket(tokenHash: string, secret: string): Promise<string> {
  const ticket = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const ticketHash = await digestBase64Url(ticket);
  const encryptedTokenHash = await encryptSecretText(tokenHash, secret);
  const expiresAt = new Date(Date.now() + 2 * 60 * 1000).toISOString();

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("spotify_login_tickets").delete().lt("expires_at", new Date().toISOString());
  const { error } = await supabaseAdmin.from("spotify_login_tickets").insert({
    ticket_hash: ticketHash,
    encrypted_token_hash: encryptedTokenHash,
    expires_at: expiresAt,
  });
  if (error) {
    throw new Error(`Could not create Spotify login ticket: ${error.message}`);
  }
  return ticket;
}

export async function consumeSpotifyLoginTicket(
  ticket: string,
  tokenEncryptionKey: string,
): Promise<{ tokenHash: string }> {
  const ticketHash = await digestBase64Url(ticket);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("spotify_login_tickets")
    .delete()
    .eq("ticket_hash", ticketHash)
    .select("encrypted_token_hash, expires_at")
    .maybeSingle();

  if (error || !data || new Date(data.expires_at).getTime() <= Date.now()) {
    throw new Error("This Spotify sign-in attempt has expired. Please try again.");
  }

  const tokenHash = await decryptSecretText(data.encrypted_token_hash, tokenEncryptionKey);
  return { tokenHash };
}

export async function completeSpotifyAuthorization(input: {
  code: string | null;
  state: string | null;
  providerError: string | null;
  clientId: string;
  clientSecret: string;
  tokenEncryptionKey: string;
}): Promise<{ redirectTo: string | null }> {
  if (!input.state) return { redirectTo: null };
  const stateHash = await digestBase64Url(input.state);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("spotify_oauth_states")
    .delete()
    .eq("state_hash", stateHash)
    .select("user_id, flow_type, code_verifier, redirect_uri, expires_at")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("Could not find or delete spotify_oauth_states:", error);
    return { redirectTo: null };
  }

  const oauthState = data as OAuthState;
  const username = await getProfileUsername(oauthState.user_id);

  if (new Date(oauthState.expires_at).getTime() <= Date.now()) {
    return { redirectTo: oauthFailureRedirect(oauthState, username, "expired") };
  }
  if (input.providerError) {
    console.error("Spotify returned provider error:", input.providerError);
    if (input.providerError === "access_denied") {
      return { redirectTo: oauthFailureRedirect(oauthState, username, "cancelled") };
    }
    return {
      redirectTo: oauthFailureRedirect(oauthState, username, "error", `Spotify returned: ${input.providerError}`),
    };
  }
  if (!input.code) {
    return { redirectTo: oauthFailureRedirect(oauthState, username, "cancelled") };
  }

  try {
    const tokens = await exchangeSpotifyCode({
      code: input.code,
      redirectUri: oauthState.redirect_uri,
      codeVerifier: oauthState.code_verifier,
      clientId: input.clientId,
      clientSecret: input.clientSecret,
    });
    const spotifyProfile = await fetchSpotifyProfile(tokens.accessToken);

    let targetUserId = oauthState.user_id;
    let loginTicket: string | null = null;

    if (oauthState.flow_type === "login") {
      const resolved = await resolveSpotifyLoginUser(spotifyProfile);
      targetUserId = resolved.userId;
      loginTicket = await createSpotifyLoginTicket(resolved.tokenHash, input.tokenEncryptionKey);
    } else if (!targetUserId) {
      throw new SpotifyAuthError("error", "Spotify linking state missing user_id");
    }

    const encryptedTokens = await encryptSpotifyTokens(tokens, input.tokenEncryptionKey);
    const expiresAt = new Date(Date.now() + tokens.expiresIn * 1000).toISOString();
    const { error: saveError } = await supabaseAdmin.from("spotify_connections").upsert({
      user_id: targetUserId,
      spotify_user_id: spotifyProfile.id,
      spotify_display_name: spotifyProfile.displayName,
      encrypted_tokens: encryptedTokens,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    });
    if (saveError) {
      console.error("Failed to save spotify_connections:", saveError);
      return {
        redirectTo: oauthFailureRedirect(oauthState, username, "error", `Database error: ${saveError.message}`),
      };
    }

    if (oauthState.flow_type === "login" && loginTicket) {
      return { redirectTo: buildCallbackRedirect(oauthState.redirect_uri, "/auth", { spotify_ticket: loginTicket }) };
    }

    const linkPathname = username ? `/u/${encodeURIComponent(username)}` : "/discover";
    return { redirectTo: buildCallbackRedirect(oauthState.redirect_uri, linkPathname, { spotify: "connected" }) };
  } catch (err) {
    console.error("Spotify authorization unexpected error:", err);
    if (err instanceof SpotifyAuthError) {
      return { redirectTo: oauthFailureRedirect(oauthState, username, err.code, err.reason) };
    }
    const reason = err instanceof Error ? err.message : "Unexpected authorization error";
    return { redirectTo: oauthFailureRedirect(oauthState, username, "error", reason) };
  }
}

export async function getSpotifyConnectionStatus(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("spotify_connections")
    .select("spotify_display_name, connected_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not load Spotify connection");
  return data ? { connected: true, displayName: data.spotify_display_name, connectedAt: data.connected_at } : { connected: false, displayName: null, connectedAt: null };
}

export async function disconnectSpotifyAccount(userId: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [connection, pendingStates] = await Promise.all([
    supabaseAdmin.from("spotify_connections").delete().eq("user_id", userId),
    supabaseAdmin.from("spotify_oauth_states").delete().eq("user_id", userId),
  ]);
  if (connection.error || pendingStates.error) throw new Error("Could not disconnect Spotify");
}

async function refreshSpotifyTokens(
  tokens: SpotifyTokens,
  clientId: string,
  clientSecret: string,
): Promise<SpotifyTokens> {
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refreshToken }),
  });
  if (!response.ok) throw new Error("Spotify connection needs to be renewed");
  const payload = (await response.json()) as SpotifyTokenResponse;
  if (typeof payload.access_token !== "string" || typeof payload.expires_in !== "number") {
    throw new Error("Spotify connection needs to be renewed");
  }
  return {
    accessToken: payload.access_token,
    refreshToken: typeof payload.refresh_token === "string" ? payload.refresh_token : tokens.refreshToken,
    expiresIn: payload.expires_in,
    tokenType: typeof payload.token_type === "string" ? payload.token_type : tokens.tokenType,
  };
}

async function tracksFromSpotify(url: string, accessToken: string): Promise<unknown[]> {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`Spotify fetch error for ${url}: status ${response.status}`, errorBody);
    throw new Error(`Spotify listening data is unavailable: ${response.status}`);
  }
  const page = (await response.json()) as { items?: unknown[] };
  return Array.isArray(page.items) ? page.items : [];
}

type ParsedSpotifyAlbum = SpotifyAlbumDto & { isFullAlbum: boolean };

function parseSpotifyAlbumObject(album: unknown): ParsedSpotifyAlbum | null {
  if (!album || typeof album !== "object") return null;
  const raw = album as {
    id?: unknown;
    name?: unknown;
    release_date?: unknown;
    album_type?: unknown;
    total_tracks?: unknown;
    artists?: Array<{ name?: unknown }>;
    images?: Array<{ url?: unknown }>;
  };
  if (typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  const cover = raw.images?.find((image) => typeof image.url === "string")?.url || raw.images?.[0]?.url;
  const artist = raw.artists?.map((entry) => entry.name).filter((name): name is string => typeof name === "string").join(", ");
  const year = typeof raw.release_date === "string" ? Number.parseInt(raw.release_date.slice(0, 4), 10) : NaN;
  const isFullAlbum =
    raw.album_type === "album" ||
    raw.album_type === "compilation" ||
    (typeof raw.total_tracks === "number" && raw.total_tracks > 2);

  return {
    id: raw.id,
    title: raw.name,
    artist: artist || "Unknown Artist",
    year: Number.isFinite(year) ? year : new Date().getUTCFullYear(),
    genre: "Pop",
    coverUrl: typeof cover === "string" ? cover : "",
    hues: [220, 260],
    tracks: [],
    isFullAlbum,
  };
}

function albumFromTrackPage(items: unknown[], recent: boolean): ParsedSpotifyAlbum[] {
  const albums: ParsedSpotifyAlbum[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const track = recent ? (item as { track?: unknown }).track : item;
    if (!track || typeof track !== "object") continue;
    const parsed = parseSpotifyAlbumObject((track as { album?: unknown }).album);
    if (parsed) albums.push(parsed);
  }
  return albums;
}

function albumsFromSavedAlbumsPage(items: unknown[]): ParsedSpotifyAlbum[] {
  const albums: ParsedSpotifyAlbum[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const parsed = parseSpotifyAlbumObject((item as { album?: unknown }).album);
    if (parsed) albums.push(parsed);
  }
  return albums;
}

export async function getUnreviewedSpotifyAlbums(input: {
  userId: string;
  clientId: string;
  clientSecret: string;
  tokenEncryptionKey: string;
}): Promise<{ connected: boolean; albums: SpotifyAlbumDto[]; totalFound: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: connection, error } = await supabaseAdmin
    .from("spotify_connections")
    .select("encrypted_tokens, expires_at")
    .eq("user_id", input.userId)
    .maybeSingle();
  if (error) {
    console.error("Could not read Spotify connection:", error);
    throw new Error("Could not read Spotify connection");
  }
  if (!connection) return { connected: false, albums: [], totalFound: 0 };

  let tokens: SpotifyTokens;
  try {
    tokens = await decryptSpotifyTokens(connection.encrypted_tokens, input.tokenEncryptionKey);
  } catch (err) {
    console.error("Could not decrypt Spotify tokens:", err);
    throw new Error("Stored Spotify connection is invalid. Please reconnect Spotify.");
  }

  // Refresh token if close to expiry
  if (new Date(connection.expires_at).getTime() <= Date.now() + 60_000) {
    try {
      tokens = await refreshSpotifyTokens(tokens, input.clientId, input.clientSecret);
      const encryptedTokens = await encryptSpotifyTokens(tokens, input.tokenEncryptionKey);
      await supabaseAdmin.from("spotify_connections").update({
        encrypted_tokens: encryptedTokens,
        expires_at: new Date(Date.now() + tokens.expiresIn * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("user_id", input.userId);
    } catch (refreshErr) {
      console.error("Could not refresh Spotify tokens:", refreshErr);
      throw new Error("Spotify connection expired. Please reconnect.");
    }
  }

  // Query saved library albums, short-term top tracks, medium-term top tracks, and recently played
  const [savedResult, shortTopResult, mediumTopResult, recentResult] = await Promise.allSettled([
    tracksFromSpotify("https://api.spotify.com/v1/me/albums?limit=50", tokens.accessToken),
    tracksFromSpotify("https://api.spotify.com/v1/me/top/tracks?time_range=short_term&limit=50", tokens.accessToken),
    tracksFromSpotify("https://api.spotify.com/v1/me/top/tracks?time_range=medium_term&limit=50", tokens.accessToken),
    tracksFromSpotify("https://api.spotify.com/v1/me/player/recently-played?limit=50", tokens.accessToken),
  ]);

  const allFailed =
    savedResult.status === "rejected" &&
    shortTopResult.status === "rejected" &&
    mediumTopResult.status === "rejected" &&
    recentResult.status === "rejected";

  if (allFailed) {
    console.error("All Spotify listening endpoints failed", {
      saved: savedResult.reason,
      shortTop: shortTopResult.reason,
      mediumTop: mediumTopResult.reason,
      recent: recentResult.reason,
    });
    throw new Error("Spotify listening data is unavailable");
  }

  const rawItems: ParsedSpotifyAlbum[] = [
    ...(savedResult.status === "fulfilled" ? albumsFromSavedAlbumsPage(savedResult.value) : []),
    ...(shortTopResult.status === "fulfilled" ? albumFromTrackPage(shortTopResult.value, false) : []),
    ...(mediumTopResult.status === "fulfilled" ? albumFromTrackPage(mediumTopResult.value, false) : []),
    ...(recentResult.status === "fulfilled" ? albumFromTrackPage(recentResult.value, true) : []),
  ];

  const reviewedResult = await supabaseAdmin.from("reviews").select("album_id").eq("user_id", input.userId);
  if (reviewedResult.error) {
    console.error("Could not load user reviews:", reviewedResult.error);
    throw new Error("Could not load your album reviews");
  }

  const reviewedIds = new Set(reviewedResult.data.map((review) => review.album_id));
  const seen = new Set<string>();

  // Prioritize full albums first, then fill with singles if needed
  const fullAlbums: SpotifyAlbumDto[] = [];
  const singles: SpotifyAlbumDto[] = [];

  for (const item of rawItems) {
    if (seen.has(item.id) || reviewedIds.has(item.id)) continue;
    seen.add(item.id);

    const { isFullAlbum, ...dto } = item;
    if (isFullAlbum) {
      fullAlbums.push(dto);
    } else {
      singles.push(dto);
    }
  }

  const albums = [...fullAlbums, ...singles].slice(0, 12);

  return { connected: true, albums, totalFound: rawItems.length };
}