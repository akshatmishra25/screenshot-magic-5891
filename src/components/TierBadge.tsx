import { tierById } from "@/lib/tiers";
import { cn } from "@/lib/utils";
import { TierGlyph } from "./TierIcon";

export function TierBadge({ tier, className }: { tier: string; className?: string }) {
  const t = tierById(tier);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-current/15 px-2.5 py-0.5 text-[11px] font-bold",
        t.soft,
        t.text,
        className,
      )}
    >
      <TierGlyph tier={t.id} className="h-3 w-3" />
      <span>{t.name}</span>
    </span>
  );
}
