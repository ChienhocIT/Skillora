/** One-off effects that answer something the person just did. All of them do nothing under reduced motion. */

const colors = ["#ffd23f", "#ff6b6b", "#3ddc97", "#4d9de0", "#b79ced", "#ffffff"];
const shapes = [
  "M12 1l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z",
  "M12 5C8-2-2 4 4 12l8 9 8-9c6-8-4-14-8-7z",
  "M4 8h16v8H4z",
];

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function layer() {
  const element = document.createElement("div");
  element.className = "fx-layer";
  element.setAttribute("aria-hidden", "true");
  document.body.append(element);
  return element;
}

/** Sticker confetti, for finished quizzes, courses and payments. */
export function celebrate(pieces = 36) {
  if (prefersReducedMotion()) return;
  const root = layer();
  let last: Animation | undefined;
  for (let i = 0; i < pieces; i++) {
    const piece = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    piece.setAttribute("viewBox", "0 0 24 24");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", shapes[i % shapes.length]);
    path.setAttribute("fill", colors[i % colors.length]);
    path.setAttribute("stroke", "#1e1b2e");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linejoin", "round");
    piece.append(path);
    const size = 16 + Math.random() * 16;
    piece.style.cssText = `position:absolute;top:0;left:${Math.random() * 100}%;width:${size}px;overflow:visible`;
    root.append(piece);
    const drift = (Math.random() - 0.5) * 30;
    last = piece.animate(
      [
        { transform: "translateY(-8vh) rotate(0)" },
        { transform: `translate(${drift}vw, 112vh) rotate(${360 + Math.random() * 540}deg)` },
      ],
      { duration: 2100, delay: i * 22, easing: "cubic-bezier(.3,.2,.7,1)", fill: "both" },
    );
  }
  last?.finished.finally(() => root.remove());
}

/** Throws a paper plane from the pressed button to the cart in the header. */
export function flyToCart(from: Element | null) {
  const target = [...document.querySelectorAll("[data-cart-target]")].find((el) => el.getClientRects().length);
  if (!from || !target || prefersReducedMotion()) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const root = layer();
  const plane = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  plane.setAttribute("viewBox", "0 0 100 100");
  plane.innerHTML =
    '<g stroke="#1e1b2e" stroke-width="5" stroke-linejoin="round"><path fill="#fff" d="M6 32L93 9L66 88L46 62L29 73L27 51Z"/><path fill="#ffd23f" d="M28 51L93 9L43 56L29 73Z"/></g>';
  plane.style.cssText = "position:absolute;left:0;top:0;width:40px;overflow:visible";
  root.append(plane);
  const start = { x: a.left + a.width / 2 - 20, y: a.top - 10 };
  const end = { x: b.left + b.width / 2 - 20, y: b.top + b.height / 2 - 20 };
  const top = Math.min(start.y, end.y) - 90;
  plane
    .animate(
      [
        { transform: `translate(${start.x}px, ${start.y}px) scale(.5)`, opacity: 0 },
        { transform: `translate(${start.x + (end.x - start.x) * 0.45}px, ${Math.max(top, 8)}px) scale(1.2) rotate(-14deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${end.x}px, ${end.y}px) scale(.45) rotate(10deg)`, opacity: 0.9 },
      ],
      { duration: 780, easing: "cubic-bezier(.45,.05,.35,1)" },
    )
    .finished.finally(() => {
      root.remove();
      target.animate([{ scale: 1 }, { scale: 1.28, rotate: "-8deg" }, { scale: 1 }], { duration: 320 });
    });
}

/** Mascot pupils follow the pointer. Returns a cleanup function. */
export function trackPupils() {
  if (prefersReducedMotion() || !window.matchMedia("(pointer: fine)").matches) return () => {};
  let frame = 0;
  const onMove = (event: PointerEvent) => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      for (const mascot of document.querySelectorAll<HTMLElement>(".mascot-box")) {
        const box = mascot.getBoundingClientRect();
        if (box.bottom < 0 || box.top > innerHeight || !box.width) continue;
        const x = event.clientX - (box.left + box.width / 2);
        const y = event.clientY - (box.top + box.height * 0.45);
        const distance = Math.hypot(x, y) || 1;
        const reach = Math.min(1, distance / 160) * 4.5;
        mascot.style.setProperty("--px", `${((x / distance) * reach).toFixed(1)}px`);
        mascot.style.setProperty("--py", `${((y / distance) * reach).toFixed(1)}px`);
      }
    });
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  return () => {
    window.removeEventListener("pointermove", onMove);
    cancelAnimationFrame(frame);
  };
}
