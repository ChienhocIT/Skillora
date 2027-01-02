"use client";

import * as React from "react";

import { Mascot, StickerBadge } from "@/components/art";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const stickers: { name: string; art: React.ReactNode }[] = [
  { name: "Pencil", art: <Mascot who="pencil" mood="celebrating" /> },
  { name: "Owl", art: <Mascot who="owl" mood="sleeping" /> },
  { name: "Bulb", art: <Mascot who="bulb" mood="surprised" /> },
  { name: "Sun", art: <StickerBadge kind="sun" color="#ffd23f" /> },
  { name: "Cup", art: <StickerBadge kind="cup" color="#b79ced" /> },
  { name: "Flame", art: <StickerBadge kind="flame" color="#ff6b6b" /> },
  { name: "Shield", art: <StickerBadge kind="shield" color="#3ddc97" /> },
  { name: "Plane", art: <StickerBadge kind="plane" color="#4d9de0" /> },
  { name: "Yellow pencil", art: <StickerBadge kind="pencil" color="#ffd23f" /> },
  { name: "Key", art: <StickerBadge kind="key" color="#ff6b6b" /> },
  { name: "Letter", art: <StickerBadge kind="mail" color="#3ddc97" /> },
  { name: "Phone", art: <StickerBadge kind="phone" color="#b79ced" /> },
];

type Point = { x: number; y: number };
/** Sticker index -> centre on the page, in percent. */
type Placed = Record<number, Point>;

const storageKey = "skillora:sticker-book";
const clamp = (value: number) => Math.min(92, Math.max(8, value));

function readBook(): Placed {
  const placed: Placed = {};
  try {
    for (const [index, point] of Object.entries(JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Placed)) {
      if (stickers[Number(index)] && Number.isFinite(point?.x) && Number.isFinite(point?.y)) {
        placed[Number(index)] = { x: clamp(point.x), y: clamp(point.y) };
      }
    }
  } catch {
    // No storage, or an unreadable page: start with an empty one.
  }
  return placed;
}

/** A page to decorate. It lives in this browser only. Render it on the client: it reads localStorage. */
export function StickerBook() {
  const [placed, setPlaced] = React.useState(readBook);
  const [dragging, setDragging] = React.useState<number | null>(null);
  const paper = React.useRef<HTMLDivElement>(null);
  const press = React.useRef<{ index: number; x: number; y: number; moved: boolean } | null>(null);

  React.useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(placed));
    } catch {
      // The page still works, it is just not remembered.
    }
  }, [placed]);

  const place = (index: number, point: Point) =>
    setPlaced((current) => ({ ...current, [index]: { x: clamp(point.x), y: clamp(point.y) } }));
  const remove = (index: number) =>
    setPlaced((current) => Object.fromEntries(Object.entries(current).filter(([key]) => Number(key) !== index)));

  /** The same drag works from the tray and on the page. */
  const drag = (index: number) => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.button) return;
      press.current = { index, x: event.clientX, y: event.clientY, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: React.PointerEvent) => {
      const start = press.current;
      const box = paper.current?.getBoundingClientRect();
      if (!start || !box) return;
      if (!start.moved && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
      start.moved = true;
      setDragging(index);
      const x = ((event.clientX - box.left) / box.width) * 100;
      const y = ((event.clientY - box.top) / box.height) * 100;
      if (placed[index] || (x > 0 && x < 100 && y > 0 && y < 100)) place(index, { x, y });
    },
    onPointerUp: () => setDragging(null),
    onPointerCancel: () => {
      press.current = null;
      setDragging(null);
    },
  });
  /** True when the click only ends a drag. */
  const endsDrag = () => {
    const moved = press.current?.moved ?? false;
    press.current = null;
    return moved;
  };

  return (
    <div className="grid gap-5">
      <div ref={paper} role="group" aria-label="Your sticker page" className="notebook h-[270px] overflow-hidden sm:h-[320px]">
        {stickers.map((sticker, index) => {
          const point = placed[index];
          if (!point) return null;
          return (
            <button
              key={sticker.name}
              type="button"
              aria-label={`${sticker.name} sticker. Arrow keys move it, Delete removes it.`}
              className={cn(
                "sticker-piece absolute w-[min(21%,88px)] -translate-1/2 cursor-grab touch-none rounded-2xl",
                dragging === index && "z-10 scale-115 cursor-grabbing",
              )}
              style={{ left: `${point.x}%`, top: `${point.y}%`, rotate: `${((index * 37) % 25) - 12}deg` }}
              {...drag(index)}
              onClick={endsDrag}
              onKeyDown={(event) => {
                const step = event.shiftKey ? 8 : 3;
                const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
                if (move) place(index, { x: point.x + move[0], y: point.y + move[1] });
                else if (event.key === "Delete" || event.key === "Backspace") remove(index);
                else return;
                event.preventDefault();
              }}
            >
              {sticker.art}
            </button>
          );
        })}
        {!Object.keys(placed).length ? (
          <p className="absolute inset-0 grid place-items-center p-10 pl-16 text-center text-[15px] font-medium text-muted-foreground">
            Drag a sticker here, or tap one below.
          </p>
        ) : null}
      </div>
      <div className="grid grid-cols-6 gap-2 lg:grid-cols-12">
        {stickers.map((sticker, index) => {
          const used = Boolean(placed[index]);
          return (
            <button
              key={sticker.name}
              type="button"
              aria-label={`${sticker.name} sticker`}
              aria-pressed={used}
              className={cn(
                "touch-none rounded-2xl p-1 transition-[translate,rotate,opacity] duration-200 ease-pop hover:-translate-y-1 hover:-rotate-6",
                used && dragging !== index && "opacity-35",
              )}
              {...drag(index)}
              onClick={() => {
                if (endsDrag()) return;
                if (used) remove(index);
                else place(index, { x: 18 + ((index * 29) % 68), y: 24 + ((index * 41) % 54) });
              }}
            >
              {sticker.art}
            </button>
          );
        })}
      </div>
      {Object.keys(placed).length ? (
        <Button variant="link" size="sm" className="w-fit px-0" onClick={() => setPlaced({})}>
          Clear the page
        </Button>
      ) : null}
    </div>
  );
}
