import { supabase } from "@/integrations/supabase/client";
import type { OAuthProviderConfig } from "./types";

export const googleOAuthProvider: OAuthProviderConfig = {
  id: "google",
  label: "Continue with Google",
  buttonClassName:
    "border border-border bg-elevated text-foreground hover:bg-muted",
  enabled: true,
  async startSignIn({ origin }) {
    const redirectTo = origin ? `${origin}/auth` : `${window.location.origin}/auth`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });
    if (error) throw error;
  },
};
