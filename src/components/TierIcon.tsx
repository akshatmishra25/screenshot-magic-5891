import { tierById, type TierId } from "@/lib/tiers";
import { cn } from "@/lib/utils";

/**
 * Cohesive vector glyph set for Lyniv's four vibe tiers, replacing raw OS emojis
 * with consistent geometric 1.85px-stroke emblems.
 */
export function TierGlyph({
  tier,
  className,
}: {
  tier: TierId | string;
  className?: string;
}) {
  const t = tierById(tier);
  const sharedProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    className: cn("h-4 w-4 shrink-0", className),
  };

  switch (t.id) {
    case "holy_grail":
      return (
        <svg {...sharedProps}>
          <path
            d="M3.5 17.5L2.5 7.5L7.8 11.2L12 4.5L16.2 11.2L21.5 7.5L20.5 17.5H3.5Z"
            fill="currentColor"
            fillOpacity={0.14}
          />
          <path d="M4.5 20H19.5" />
          <circle cx="12" cy="13.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "active_rotation":
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.12} />
          <path d="M7.8 7.8A6 6 0 0 1 16.2 7.8" />
          <path d="M16.2 16.2A6 6 0 0 1 7.8 16.2" />
          <circle cx="12" cy="12" r="2.6" />
          <circle cx="12" cy="12" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case "lofi_beats":
      return (
        <svg {...sharedProps}>
          <path d="M4 13.5V12a8 8 0 0 1 16 0v1.5" />
          <rect x="3" y="13.5" width="4" height="6.5" rx="2" fill="currentColor" fillOpacity={0.16} />
          <rect x="17" y="13.5" width="4" height="6.5" rx="2" fill="currentColor" fillOpacity={0.16} />
          <path d="M9.5 16.5v-2m2.5 3v-4m2.5 3v-2" />
        </svg>
      );
    case "sonic_pollution":
      return (
        <svg {...sharedProps}>
          <path
            d="M11 5.5L6.5 9H3.5v6h3L11 18.5V5.5Z"
            fill="currentColor"
            fillOpacity={0.14}
          />
          <path d="M15.5 9.5L20.5 14.5" />
          <path d="M20.5 9.5L15.5 14.5" />
        </svg>
      );
  }
}

/**
 * Framed icon medallion for vibe tier selectors, landing showcase cards, and switch tiles.
 */
export function TierMedallion({
  tier,
  active = false,
  size = "md",
  className,
}: {
  tier: TierId | string;
  active?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const t = tierById(tier);
  const boxSize =
    size === "sm" ? "h-7 w-7 rounded-lg" : size === "lg" ? "h-11 w-11 rounded-xl" : "h-9 w-9 rounded-lg";
  const iconSize = size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-5 w-5" : "h-4 w-4";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center border transition-all",
        boxSize,
        t.text,
        active
          ? `${t.soft} ${t.border} shadow-sm`
          : "border-border/80 bg-background/50",
        className,
      )}
    >
      <TierGlyph tier={t.id} className={iconSize} />
    </span>
  );
}
