import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LynivWordmark } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { SPOTIFY_BUSINESS_TIER } from "@/lib/feature-flags";
import { getEnabledOAuthProviders, type OAuthProviderConfig, type OAuthProviderId } from "@/lib/oauth";
import { completeSpotifyLogin, startSpotifyLogin } from "@/lib/spotify-link.functions";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Lyniv" },
      { name: "description", content: "Sign in or create your Lyniv account to start rating albums." },
      { property: "og:title", content: "Sign in — Lyniv" },
      { property: "og:description", content: "Sign in or create your Lyniv account to start rating albums." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function OAuthProviderIcon({ id }: { id: OAuthProviderId }) {
  if (id === "google") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
        />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.674.466-1.027.252-2.814-1.72-6.356-2.109-10.528-1.156-.402.092-.801-.16-.893-.562-.092-.403.16-.802.562-.894 4.571-1.045 8.492-.598 11.634 1.333.353.214.466.674.252 1.027zm1.465-3.259c-.27.441-.847.58-1.288.31-3.221-1.98-8.132-2.553-11.942-1.396-.498.151-1.025-.133-1.176-.63-.151-.498.133-1.025.63-1.177 4.357-1.322 9.776-.682 13.466 1.585.441.27.58.847.31 1.308zm.126-3.41c-3.863-2.294-10.237-2.506-13.914-1.39-.593.18-1.223-.153-1.403-.746-.18-.593.153-1.223.746-1.403 4.23-1.284 11.274-1.037 15.714 1.6c.532.316.707 1.008.392 1.54-.316.533-1.008.708-1.535.399z" />
    </svg>
  );
}

function AuthPage() {
  const [mode, setMode] = useState<"in" | "up" | "forgot" | "reset">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<OAuthProviderId | null>(null);
  const [sent, setSent] = useState<"signup" | "reset" | null>(null);
  const { session, loading: authLoading, passwordRecovery, clearPasswordRecovery } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const beginSpotifyLogin = useServerFn(startSpotifyLogin);
  const finishSpotifyLogin = useServerFn(completeSpotifyLogin);
  const oauthProviders = getEnabledOAuthProviders();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const oauthError = params.get("error_description") || hashParams.get("error_description") || params.get("error");
    const urlMode = params.get("mode");
    const isRecoveryHash = hashParams.get("type") === "recovery";
    const ticket = params.get("spotify_ticket");
    const status = params.get("spotify");
    const reason = params.get("spotify_reason");

    if (urlMode === "reset" || isRecoveryHash) {
      setMode("reset");
    }

    if (ticket || status || reason || oauthError || urlMode) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("spotify_ticket");
      cleanUrl.searchParams.delete("spotify");
      cleanUrl.searchParams.delete("spotify_reason");
      cleanUrl.searchParams.delete("error");
      cleanUrl.searchParams.delete("error_description");
      cleanUrl.searchParams.delete("error_code");
      cleanUrl.searchParams.delete("mode");
      if (hashParams.has("error") || hashParams.has("error_description")) {
        cleanUrl.hash = "";
      }
      window.history.replaceState(window.history.state, "", cleanUrl);
    }

    if (oauthError) {
      toast.error(oauthError);
    }

    if (!SPOTIFY_BUSINESS_TIER) return;

    if (status === "cancelled") toast.message("Spotify sign-in was cancelled");
    if (status === "expired") toast.error("That Spotify sign-in attempt expired. Please try again.");
    if (status === "not_allowed" || status === "error") {
      toast.error(reason || "Could not sign in with Spotify. Please try again.");
    }

    if (!ticket) return;

    setOauthBusy("spotify");
    void (async () => {
      try {
        const { tokenHash } = await finishSpotifyLogin({ data: { ticket } });
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "magiclink",
        });
        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ["spotify-connection"] });
        await queryClient.invalidateQueries({ queryKey: ["spotify-recommendations"] });
        toast.success("Signed in with Spotify");
        navigate({ to: "/discover", replace: true });
      } catch (err) {
        console.error("Could not finish Spotify sign-in:", err);
        toast.error(err instanceof Error ? err.message : "Could not sign in with Spotify. Please try again.");
        setOauthBusy(null);
      }
    })();
  }, [finishSpotifyLogin, navigate, queryClient]);

  useEffect(() => {
    if (passwordRecovery) {
      setMode("reset");
    }
  }, [passwordRecovery]);

  useEffect(() => {
    if (session && !oauthBusy && !passwordRecovery && mode !== "reset") {
      navigate({ to: "/discover", replace: true });
    }
  }, [session, oauthBusy, passwordRecovery, mode, navigate]);

  const handleOAuthLogin = async (provider: OAuthProviderConfig) => {
    setOauthBusy(provider.id);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : undefined;
      await provider.startSignIn({
        origin,
        startSpotifyLogin: beginSpotifyLogin,
      });
    } catch (err) {
      console.error(`Could not start ${provider.id} sign-in:`, err);
      toast.error(err instanceof Error ? err.message : `Could not start ${provider.label}. Please try again.`);
      setOauthBusy(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) setSent("signup");
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth?mode=reset`,
        });
        if (error) throw error;
        setSent("reset");
      } else if (mode === "reset") {
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        clearPasswordRecovery();
        setPassword("");
        setConfirmPassword("");
        toast.success("Password updated");
        navigate({ to: "/discover", replace: true });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const backToSignIn = async () => {
    if (mode === "reset" && session) {
      await supabase.auth.signOut();
    }
    clearPasswordRecovery();
    setSent(null);
    setPassword("");
    setConfirmPassword("");
    setMode("in");
  };

  const heading =
    mode === "in"
      ? "Welcome back"
      : mode === "up"
        ? "Join Lyniv"
        : mode === "forgot"
          ? "Reset password"
          : "Set new password";

  const subheading =
    mode === "forgot"
      ? "Enter your email and we'll send a reset link."
      : mode === "reset"
        ? "Choose a new password for your Lyniv account."
        : "Rate albums by vibe, not stars.";

  const input = "w-full rounded-md border bg-elevated px-4 py-3 text-sm outline-none ring-primary focus:ring-2";

  return (
    <div className="bg-hero flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl bg-card p-8 shadow-card">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <LynivWordmark className="h-11" />
          <h1 className="text-2xl font-bold">{heading}</h1>
          <p className="text-sm text-muted-foreground">{subheading}</p>
        </div>
        {sent ? (
          <div className="space-y-4 text-center text-sm">
            <p>
              {sent === "reset" ? (
                <>
                  Check <span className="font-bold">{email}</span> for a password reset link, then follow it to set a new password.
                </>
              ) : (
                <>
                  Check <span className="font-bold">{email}</span> for a confirmation link, then come back to sign in.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={backToSignIn}
              className="font-bold text-primary hover:underline"
            >
              Back to sign in
            </button>
          </div>
        ) : mode === "forgot" ? (
          <>
            <form onSubmit={submit} className="space-y-3">
              <input
                className={input}
                type="email"
                aria-label="Email"
                autoComplete="email"
                required
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button
                disabled={busy}
                className="w-full rounded-full bg-foreground py-3 text-sm font-bold text-background transition hover:scale-[1.02] disabled:opacity-50"
              >
                {busy ? "Sending…" : "Send reset link"}
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-muted-foreground">
              Remembered it?{" "}
              <button type="button" onClick={backToSignIn} className="font-bold text-foreground hover:underline">
                Back to sign in
              </button>
            </p>
          </>
        ) : mode === "reset" ? (
          authLoading ? (
            <p className="text-center text-sm text-muted-foreground">Verifying reset link…</p>
          ) : !session ? (
            <div className="space-y-4 text-center text-sm">
              <p className="text-muted-foreground">This password reset link is invalid or has expired.</p>
              <button
                type="button"
                onClick={() => {
                  setSent(null);
                  setMode("forgot");
                }}
                className="w-full rounded-full bg-foreground py-3 text-sm font-bold text-background transition hover:scale-[1.02]"
              >
                Request a new link
              </button>
              <button type="button" onClick={backToSignIn} className="font-bold text-foreground hover:underline">
                Back to sign in
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={submit} className="space-y-3">
                <input
                  className={input}
                  type="password"
                  aria-label="New password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="New password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <input
                  className={input}
                  type="password"
                  aria-label="Confirm new password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  disabled={busy}
                  className="w-full rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground transition hover:scale-[1.02] disabled:opacity-50"
                >
                  {busy ? "Updating…" : "Update password"}
                </button>
              </form>
              <p className="mt-5 text-center text-sm text-muted-foreground">
                <button type="button" onClick={backToSignIn} className="font-bold text-foreground hover:underline">
                  Cancel and sign in
                </button>
              </p>
            </>
          )
        ) : (
          <>
            {oauthProviders.length > 0 && (
              <>
                <div className="mb-4 space-y-2.5">
                  {oauthProviders.map((provider) => (
                    <button
                      key={provider.id}
                      type="button"
                      disabled={busy || oauthBusy !== null}
                      onClick={() => handleOAuthLogin(provider)}
                      className={`flex w-full items-center justify-center gap-2.5 rounded-full py-3 text-sm font-bold transition hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100 ${provider.buttonClassName}`}
                    >
                      <OAuthProviderIcon id={provider.id} />
                      <span>{oauthBusy === provider.id ? "Connecting…" : provider.label}</span>
                    </button>
                  ))}
                </div>
                <div className="mb-4 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
                </div>
              </>
            )}
            <form onSubmit={submit} className="space-y-3">
              <input
                className={input}
                type="email"
                aria-label="Email"
                autoComplete="email"
                required
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <input
                className={input}
                type="password"
                aria-label="Password"
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                required
                minLength={6}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {mode === "in" && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSent(null);
                      setPassword("");
                      setMode("forgot");
                    }}
                    className="text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
              <button disabled={busy || oauthBusy !== null} className="w-full rounded-full bg-foreground py-3 text-sm font-bold text-background transition hover:scale-[1.02] disabled:opacity-50">
                {busy ? "…" : mode === "in" ? "Sign in" : "Create account"}
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-muted-foreground">
              {mode === "in" ? "New here?" : "Already have an account?"}{" "}
              <button type="button" onClick={() => setMode(mode === "in" ? "up" : "in")} className="font-bold text-foreground hover:underline">
                {mode === "in" ? "Sign up" : "Sign in"}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
