# Design system: Skillora sticker kit

Source: the Skillora Developer Kit. This file describes how the kit is applied in `skillora_web`. Tokens live in `src/app/globals.css`, drawings in `src/components/art`, one-off effects in `src/lib/motion.ts`.

## Idea

Everything important is a die-cut sticker on dotted paper: ink outline, white rim, hard shadow that never blurs. The cast (pencil, owl, bulb) is the memorable part. Keep the rest quiet: forms, tables and long text are plain.

## Tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `#fff8ec` paper | `#242134` | page |
| `card` | `#ffffff` | `#322f46` | stickers, fields |
| `foreground`, `primary` | `#1e1b2e` ink | `#fff8ec` | text |
| `stroke` | `#1e1b2e` | `#100d1c` | outlines |
| `gold` | `#ffd23f` | same | the one main action, the active item |
| `lilac`, `mint`, `coral`, `note` | see CSS | same | teaching and AI, done, small accents, hints |
| `destructive` | `#b02a3c` | `#ff9fa6` | errors, deleting |
| `ring` | `#2477bd` | `#7fc0ff` | keyboard focus |

- Sticker colours do not change at night. Text on them is always `text-coal`, never `text-foreground`.
- Type: Be Vietnam Pro, headings 800 with tight tracking, body 500. Nothing below 12px.
- Corners are slightly uneven on purpose: `--radius-card`, `--radius-panel`, `--radius-button`.
- Money is `vi-VN` (`590.000 ₫`). The interface is English, so dates are `en-GB` (`20 Nov 2026, 10:00`). Always use `lib/format.ts`.

## Building blocks

- Surfaces: `.sticker`, with `.sticker-gold`, `.sticker-honey` or `.sticker-lilac` for the one that matters most; `.note` for hints; `.dashed-rule` between rows. Do not put a sticker in a sticker.
- Fields: `<Field label hint error>{(control) => <Input {...control} />}</Field>` ties label, hint and error together for screen readers.
- Lists: `Pager`, `EmptyState`, `ErrorState`, `PageSkeleton`, `StatusBadge`. Tables use `.stack-table` and `data-label`, and become cards on phones.
- Irreversible actions go through `ConfirmActionDialog`, or `ReasonDialog` when someone must read why.
- `CourseCover` draws a cover from the title when a course has no image.
- Links typed by people pass through `externalUrl` or `internalPath` (`lib/safe-url.ts`) before they become an `href`.

## Motion

- One entrance: the cast on the home page is stuck down one by one, then the plane flies in. No scroll reveals elsewhere.
- Everything else answers a person: buttons press into their shadow, folds open, a plane flies to the cart, meters fill, confetti falls for a payment, a passed quiz, a certificate.
- Curves: `ease-sticker` for things that move, `ease-pop` for things that are stuck on.
- `prefers-reduced-motion` stops all of it. Effects in `lib/motion.ts` check it themselves.

## Layout

- Public pages: `MarketplaceLayout`. Workspaces: `AppShell` with the menu of the role. Admin routes get shell and role check from `app/admin/layout.tsx`.
- Check 375, 768, 1024 and 1440px, light and dark. Touch targets are 44px where the finger is the likely pointer.

## Not in the product, on purpose

The kit prototype also has XP, streaks, sounds and a demo role switch. The backend has no data for them, so the app does not show made-up numbers.
