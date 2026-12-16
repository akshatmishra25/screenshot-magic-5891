# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary audience:** Everyday music listeners logging albums they spin, tracking what they think, and organizing their listening by vibe.
- **Secondary audience:** Social music critics and friends browsing each other's profiles, reviews, likes, comments, and taste over time.

## Product Purpose

Lyniv helps listeners log albums and sort them into four vibe tiers instead of traditional star ratings, write short or thoughtful reviews, discover albums through community reviews and curated catalog picks, follow other listeners, and share review cards externally.

## Positioning

- **Confirmed differentiator:** Replaces granular numeric/star ratings with four opinionated vibe tiers (*The Holy Grail*, *Active Rotation*, *Lofi Beats*, *Not my cup of tea*).
- **Open / undecided:** Broader long-term competitive positioning and retention loops beyond vibe-tier album logging and community reviews (marked undecided by product owner).

## Operating Context

- Core user loop spans quick album lookup (`/search`), rating and reviewing an album (`/album/$id`), browsing community reviews and trending/top albums (`/discover`), managing personal history and social connections (`/u/$username`), and sharing generated PNG review cards (`ShareReviewDialog`).
- Supports guest browsing of public pages alongside authenticated personal actions (`/auth`, likes, comments/replies, follows, profile edits).

## Capabilities and Constraints

- **Rating tiers (`src/lib/tiers.ts`):** Four fixed vibe tiers: `holy_grail` (*The Holy Grail*, 👑), `active_rotation` (*Active Rotation*, 🚗), `lofi_beats` (*Lofi Beats*, 🧹), and `sonic_pollution` (*Not my cup of tea*, 🔇).
- **Spotify integration boundary (`src/lib/feature-flags.ts`, `AGENTS.md`):** `SPOTIFY_BUSINESS_TIER` defaults to `false`, restricting Spotify integration to public catalog search and album metadata; Spotify OAuth login, Spotify profile linking, and personalized Spotify rotation feeds remain gated behind `SPOTIFY_BUSINESS_TIER`.
- **Auth & backend (`src/routes/auth.tsx`, `AGENTS.md`):** Email/password, Google OAuth, and forgot/reset password via Supabase; Spotify credential exchange and OAuth callbacks must remain in same-origin TanStack server routes with tokens encrypted at rest.
- **Repository sync (`AGENTS.md`):** Connected to Lovable; published git history on the connected branch must not be rewritten (no force-push, rebase, amend, or squash of pushed commits), and `.env` / `.env.local` must never be committed.
- **Undecided facts:** Long-term third-party listening-history sync alternatives while `SPOTIFY_BUSINESS_TIER` is `false` (e.g., ListenBrainz or similar), and future collections/lists scope beyond reviews.

## Brand Commitments

- **Name:** Lyniv
- **Tagline / core framing in app (`src/routes/index.tsx`):** "Rate albums by vibe" / "Forget stars. Rate the vibe."
- **Brand assets (`public/`):** `lyniv-wordmark.png`, `lyniv-logo.png`, `favicon.png`, `favicon.ico`.

## Evidence on Hand

- Working web routes in `src/routes/`: `/` (landing), `/auth`, `/discover`, `/search`, `/album/$id`, `/_authenticated/u/$username`, plus public Spotify server API routes under `src/routes/api/public/`.
- Existing copy, tier taxonomy, and sample showcase albums (`SHOWCASE` placeholders + live Spotify metadata lookup) in `src/routes/index.tsx`, `src/lib/tiers.ts`, and `src/lib/albums.ts`.
- Community features implemented in Supabase-backed helpers (`src/lib/reviews.ts`, `src/lib/follows.ts`, `src/lib/share-card.ts`).
- No verified external testimonials, user counts, or press quotes on hand — do not fabricate.

## Product Principles

1. **Vibe over decimal scores:** Keep the four-tier model central and immediately legible rather than sliding back toward numerical ratings.
2. **Low-friction logging for everyday listeners:** Make finding an album, assigning its tier, and posting or sharing effortless on both phone and desktop.
3. **Community without noise:** Highlight real listener takes, follows, likes, and threaded replies without cluttering album art or personal profiles.
4. **Honest capability boundaries:** Never promise live Spotify personal rotation or unshipped features unless `SPOTIFY_BUSINESS_TIER` or the backing integration is actually enabled.
