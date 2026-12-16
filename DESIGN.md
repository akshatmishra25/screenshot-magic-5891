---
name: Lyniv
description: Dark vinyl-shelf sanctuary for logging albums into four opinionated vibe tiers.
colors:
  obsidian-canvas: "oklch(0.17 0 0)"
  chalk-ink: "oklch(0.97 0 0)"
  charcoal-vinyl: "oklch(0.205 0 0)"
  elevated-sleeve: "oklch(0.25 0 0)"
  muted-ash: "oklch(0.7 0 0)"
  secondary-slate: "oklch(0.26 0 0)"
  hairline-border: "oklch(1 0 0 / 9%)"
  hairline-input: "oklch(1 0 0 / 12%)"
  signal-emerald: "oklch(0.72 0.19 150)"
  emerald-ink: "oklch(0.15 0 0)"
  midnight-violet: "oklch(0.62 0.24 300)"
  grail-gold: "oklch(0.84 0.16 85)"
  rotation-emerald: "oklch(0.72 0.19 150)"
  lofi-violet: "oklch(0.68 0.2 290)"
  pollution-crimson: "oklch(0.64 0.22 25)"
  destructive-red: "oklch(0.63 0.22 25)"
typography:
  display:
    fontFamily: "Space Grotesk, Manrope, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Space Grotesk, Manrope, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Space Grotesk, Manrope, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  2xl: "20px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.signal-emerald}"
    textColor: "{colors.emerald-ink}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "36px"
  button-secondary:
    backgroundColor: "{colors.secondary-slate}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.obsidian-canvas}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "36px"
  tier-badge:
    backgroundColor: "{colors.charcoal-vinyl}"
    textColor: "{colors.chalk-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  search-input:
    backgroundColor: "{colors.elevated-sleeve}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.full}"
    padding: "12px 20px"
  album-card:
    backgroundColor: "{colors.charcoal-vinyl}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.sm}"
    padding: "12px"
  review-card:
    backgroundColor: "{colors.charcoal-vinyl}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.sm}"
    padding: "12px"
---

# Design System: Lyniv

## Overview

**Creative North Star: "The Midnight Crate"**

Lyniv is built as a dark, calm listening shelf where album artwork carries the emotional color of the page and neutral surfaces stay quietly out of the way. Instead of competing with covers through loud chrome or decorative gradients, the interface steps cleanly across subtle dark luminance levels so everyday listeners and social critics can scan reviews, sort vibe tiers, and browse feeds effortlessly on desktop or mobile.

Color signal is disciplined: emerald green marks primary calls to action and focus states, while each of the four vibe tiers owns a distinct semantic hue (*Grail Gold*, *Rotation Emerald*, *Lofi Violet*, and *Pollution Crimson*) so taste signals read at a glance.

**Key Characteristics:**
- Dark-first obsidian surfaces anchored by album art rather than chrome
- Geometric Space Grotesk headlines paired with crisp Manrope UI copy
- Expressive four-tier hue system replacing star-rating clutter
- Subtle tonal elevation with ambient cover shadows reserved for sleeve art and dialogs

## Colors

A dark neutral surface stack keeps focus on album sleeves while preserving clear hierarchy across primary actions and vibe-tier semantics.

### Primary
- **Signal Emerald** (`oklch(0.72 0.19 150)`): Primary buttons, focus rings, active highlights, and hero emphasis copy. Paired with **Emerald Ink** (`oklch(0.15 0 0)`) for crisp contrast on solid green CTAs.

### Secondary
- **Midnight Violet** (`oklch(0.62 0.24 300)`): Secondary ambient hero glow and complementary interactive accent hover surface.

### Semantic Vibe Tiers
- **Grail Gold** (`oklch(0.84 0.16 85)`): Used at 15% soft tint with gold foreground text and icon for *The Holy Grail*.
- **Rotation Emerald** (`oklch(0.72 0.19 150)`): Used at 15% soft tint with emerald foreground for *Active Rotation*.
- **Lofi Violet** (`oklch(0.68 0.2 290)`): Used at 15% soft tint with violet foreground for *Lofi Beats*.
- **Pollution Crimson** (`oklch(0.64 0.22 25)`): Used at 15% soft tint with crimson foreground for *Not my cup of tea*, alongside **Destructive Red** (`oklch(0.63 0.22 25)`) for error and destructive actions.

### Neutral
- **Obsidian Canvas** (`oklch(0.17 0 0)`): Base viewport background (`html` set to dark color-scheme).
- **Charcoal Vinyl** (`oklch(0.205 0 0)`): Default surface for album cards, review cards, landing tier tiles, and navigation rail.
- **Elevated Sleeve** (`oklch(0.25 0 0)`): Interactive hover state, active navigation pills, avatar fallbacks, and search bar container.
- **Secondary Slate** (`oklch(0.26 0 0)`): Secondary button fills; **Hairline Border** (`oklch(1 0 0 / 9%)`) and **Hairline Input** (`oklch(1 0 0 / 12%)`) define quiet boundaries.
- **Chalk Ink** (`oklch(0.97 0 0)`) and **Muted Ash** (`oklch(0.7 0 0)`): Primary copy and secondary artist/timestamp metadata.

### Named Rules
**The Artwork-First Color Rule.** Neutral containers stay within dark neutral luminance steps (`oklch(0.17 0 0)` to `oklch(0.26 0 0)`), reserving saturated chroma strictly for primary actions, album artwork/hero washes, and tier badges.

## Typography

**Display / Body Fonts:** `"Space Grotesk", "Manrope", sans-serif` for headings (`h1`–`h3`) and display moments; `"Manrope", ui-sans-serif, system-ui, sans-serif` for UI copy, metadata, and form controls. Headings carry a `-0.02em` tracking offset for compact geometric presence.

### Hierarchy
- **Display** (`700`, `3rem`–`4.5rem`, line-height `1.05`, tracking `-0.02em`): Landing hero headline and error status code (`404`).
- **Headline** (`700`, `1.875rem`, line-height `1.2`, tracking `-0.02em`): Top-level app page titles such as Search and Discover section headers.
- **Title** (`700`, `1.125rem`, line-height `1.35`, tracking `-0.02em`): Card titles, dialog headers, and profile display headers.
- **Body** (`400`–`500`, `0.875rem`, line-height `1.5`, tracking `0em`): Review text, descriptions, form labels, and navigation links.
- **Label** (`700`, `0.6875rem`, line-height `1.3`, tracking `0em`): Compact tier pills, artist/year metadata, and secondary counts.

## Layout

App pages use a persistent desktop left navigation rail (`256px` fixed sticky sidebar at `md:` and up) paired with a fluid single-column workspace (`pb-10` on desktop, `pb-24` on mobile to clear the fixed bottom tab bar). Outer page padding steps from `16px` on mobile to `40px` (`px-10`) on desktop (`48px` on the marketing landing page within a `1152px` centered container).

Album shelves adapt from 2 columns on phones to 3 columns on small tablets and 5 columns on large viewports with uniform `12px` grid gaps.

## Elevation & Depth

Hierarchy relies on tonal layering between **Obsidian Canvas**, **Charcoal Vinyl**, and **Elevated Sleeve**, keeping cards structurally calm while lifting physical album covers and overlay dialogs forward.

**Shadow Vocabulary:**
- **Cover Ambient Lift** (`0 12px 32px -12px oklch(0 0 0 / 70%)`): Applied directly beneath album covers (`shadow-card`) on grids and showcases to separate photography from the dark shelf.
- **Overlay Surface Shadow**: Standard soft dialog and button shadows used only on floating popovers, dialogs, and primary buttons.

**The Single-Boundary Elevation Rule.** Surfaces prefer tonal stepping (`background` -> `card` -> `elevated`) or a crisp 1px border (`oklch(1 0 0 / 9%)`) instead of heavy outer drop shadows on every feed item.

## Shapes

Lyniv pairs soft square corners for editorial and album surfaces (`8px` on album cards, review items, inputs, and standard buttons; `12px` base `--radius` on dialogs, hero tier cards, and app mark tiles) with full pill geometry (`9999px`) on primary marketing CTAs, search inputs, follow toggles, and vibe-tier badges.

## Components

- **Buttons (`src/components/ui/button.tsx`):** Crisp `36px` standard action controls (`8px` radius on UI buttons; full pill on marketing/hero CTAs) across `default` (Signal Emerald fill), `secondary` (Secondary Slate), `outline` (Obsidian Canvas + Hairline Input border), `ghost`, `destructive`, and `link` variants, with `focus-visible:ring-1` emerald focus rings and `50%` opacity disabled states.
- **TierBadge (`src/components/TierBadge.tsx`):** Signature compact pill (`rounded-full`, `2px 8px` padding, `11px` bold label) pairing a Lucide icon (`12px`) with a 15% soft tier-colored tint and matching text hue.
- **SearchBar (`src/components/SearchBar.tsx`):** Full-pill search capsule on Elevated Sleeve surface with `2px` Signal Emerald `focus-within` ring and subtle left search icon.
- **AlbumCard (`src/components/AlbumCard.tsx`):** Vertical sleeve tile (`Charcoal Vinyl`, `12px` padding, `8px` radius) that lifts `-4px` to Elevated Sleeve on hover while scaling the shadowed album cover `1.02x`.
- **ReviewCard (`src/components/ReviewCard.tsx`):** Horizontal review item (`Charcoal Vinyl`, `12px` padding, `8px` radius) pairing a `64px` square album cover thumbnail on the left with reviewer header, `TierBadge`, review excerpt, and like/comment/share action triggers.
- **Navigation (`src/components/AppShell.tsx`):** Sticky desktop sidebar (`256px`, Charcoal Vinyl) with Lyniv wordmark and active Elevated Slate pill; replaced on viewports `<768px` by a fixed blurred bottom navigation bar (`bg-card/95 backdrop-blur`).

## Do's and Don'ts

### Do:
- **Do** keep neutral surfaces on `oklch(0.17 0 0)`, `oklch(0.205 0 0)`, and `oklch(0.25 0 0)` so album art provides the chromatic variety.
- **Do** use the four semantic tier hues consistently via `tiers.ts` and `TierBadge` whenever displaying ratings.
- **Do** preserve `12px` (`md`) spacing across dense grids and reserve `--shadow-card` (`0 12px 32px -12px oklch(0 0 0 / 70%)`) for album artwork and floating containers.
- **Do** keep primary app actions reachable with keyboard focus (`focus-visible` emerald ring) and responsive spacing above the mobile bottom bar (`pb-24`).

### Don't:
- **Don't** introduce light-mode white surfaces or arbitrary off-palette hex colors where CSS tokens exist.
- **Don't** replace vibe tiers with numeric or 5-star UI patterns.
- **Don't** stack heavy box shadows onto flat feed cards that already use tonal contrast or hairline borders.
- **Don't** skip accessible contrast or clear interactive hit areas on mobile controls.
