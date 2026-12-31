import { StickerBadge, type BadgeKind } from "@/components/art";
import { CountUp } from "@/components/count-up";
import { cn } from "@/lib/utils";

/** Stat stickers tilt a little, each the other way from its neighbour. */
export function MetricCard({
  title,
  value,
  detail,
  badge,
  color,
}: {
  title: string;
  value: React.ReactNode;
  detail?: string;
  badge: BadgeKind;
  color?: string;
}) {
  return (
    <div className="sticker group flex items-center gap-4 px-5 py-4 transition-[rotate] duration-300 ease-pop odd:-rotate-[0.7deg] even:rotate-[0.8deg] hover:rotate-0 max-sm:flex-col max-sm:gap-1.5 max-sm:px-2 max-sm:text-center">
      <StickerBadge
        kind={badge}
        color={color}
        className="w-14 transition-[rotate,scale] duration-300 ease-pop group-even:rotate-10 group-hover:scale-110 group-hover:-rotate-8 max-sm:w-9"
      />
      <div className="min-w-0">
        <p
          className={cn(
            "leading-tight font-extrabold tracking-[-0.055em] tabular-nums [overflow-wrap:anywhere]",
            // Money arrives as text and is much longer than a count.
            typeof value === "number" ? "text-[1.65rem]" : "text-lg sm:text-xl",
          )}
        >
          {typeof value === "number" ? <CountUp value={value} /> : value}
        </p>
        <p className="text-[13px] leading-snug font-extrabold">{title}</p>
        {detail ? <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p> : null}
      </div>
    </div>
  );
}
