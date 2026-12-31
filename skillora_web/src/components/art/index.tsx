import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";
import { courseCover } from "./course-cover-art";
import { I, R, W, Y, badge, dood, love, mascot, path, svg } from "./draw";
import type { BadgeKind, DoodleKind, MascotKind, Mood } from "./draw";

export type { BadgeKind, DoodleKind, MascotKind, Mood };

const characters = { pencil: 0, owl: 1, bulb: 2 } as const satisfies Record<string, MascotKind>;
const moods = { happy: 0, surprised: 1, thinking: 2, sad: 3, celebrating: 4, sleeping: 5 } as const satisfies Record<string, Mood>;

export type Character = keyof typeof characters;
export type MascotMood = keyof typeof moods;

/** Decorative only. The text next to a mascot must carry the message. */
export function Mascot({
  who = "pencil",
  mood = "happy",
  className,
  style,
}: {
  who?: Character;
  mood?: MascotMood;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("mascot-box", className)}
      style={style}
      dangerouslySetInnerHTML={{ __html: mascot(characters[who], moods[mood]) }}
    />
  );
}

export function Doodle({ kind, color, className, style }: { kind: DoodleKind; color?: string; className?: string; style?: CSSProperties }) {
  return (
    <span aria-hidden="true" className={cn("doodle", className)} style={style} dangerouslySetInnerHTML={{ __html: dood(kind, color) }} />
  );
}

export function StickerBadge({ kind, color, className }: { kind: BadgeKind; color?: string; className?: string }) {
  return <span aria-hidden="true" className={cn("sticker-badge", className)} dangerouslySetInnerHTML={{ __html: badge(kind, color) }} />;
}

export function CourseCover({ title, className }: { title: string; className?: string }) {
  const { color, markup } = courseCover(title);
  return (
    <div
      role="img"
      aria-label={`Course cover for ${title}`}
      className={cn("sticker-cover absolute inset-0", className)}
      style={{ backgroundColor: color }}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

const trails = svg(
  path("M51 95C31 46 113 21 96 51C80 74 58 17 146 13", "none", 2.4, I, 'stroke-dasharray="6 8" class="trail"') +
    love(310, 30, 0.57, R, 13) +
    path("M95 187Q200 163 394 193 M78 206Q240 188 336 214", "none", 4),
  "0 0 490 240",
);

/** The three mascots together: the one big moment on the home page and the welcome banners. */
export function HeroCast({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("cast", className)}>
      <span className="cast-trails" dangerouslySetInnerHTML={{ __html: trails }} />
      <StickerBadge kind="plane" color={W} className="cast-plane" />
      <Doodle kind="star" color={W} className="cast-star" />
      <Doodle kind="spark" color={W} className="cast-spark" />
      <Mascot who="owl" className="cast-owl" />
      <Mascot who="bulb" mood="celebrating" className="cast-bulb" />
      <Mascot who="pencil" className="cast-lead" />
    </div>
  );
}

/** The white sticker outline used by every drawing. Rendered once in the root layout. */
export function StickerFilter() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      <defs>
        <filter id="cut" x="-35%" y="-35%" width="170%" height="180%" colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="dilate" radius="5" result="wide" />
          <feGaussianBlur in="wide" stdDeviation="2.25" result="blur" />
          <feComponentTransfer in="blur" result="outline">
            <feFuncA type="linear" slope="9" intercept="-2.5" />
          </feComponentTransfer>
          <feFlood floodColor={I} floodOpacity=".93" />
          <feComposite in2="outline" operator="in" />
          <feOffset dx="1" dy="5" result="shade" />
          <feFlood floodColor="white" />
          <feComposite in2="outline" operator="in" result="white" />
          <feMerge>
            <feMergeNode in="shade" />
            <feMergeNode in="white" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}

/** The smiling star from the logo. */
export function StarMark({ className }: { className?: string }) {
  return <StickerBadge kind="sun" color={Y} className={className} />;
}
