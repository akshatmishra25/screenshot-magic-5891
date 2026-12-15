export type OAuthProviderId = "google" | "spotify";

export type OAuthSignInContext = {
  origin: string | undefined;
  startSpotifyLogin: (input: { data: { origin?: string } }) => Promise<{ authorizationUrl: string }>;
};

export type OAuthProviderConfig = {
  id: OAuthProviderId;
  label: string;
  buttonClassName: string;
  enabled: boolean;
  startSignIn: (context: OAuthSignInContext) => Promise<void>;
};
