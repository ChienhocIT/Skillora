"use client";

import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { prefersReducedMotion } from "@/lib/motion";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";

  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!document.startViewTransition || prefersReducedMotion()) {
      setTheme(nextTheme);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = document.startViewTransition(() => {
      flushSync(() => setTheme(nextTheme));
      // next-themes sets the class in an effect, which can run after the snapshot.
      document.documentElement.classList.toggle("dark", nextTheme === "dark");
    });
    transition.ready
      .then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 480, easing: "cubic-bezier(.22,.82,.29,1)", pseudoElement: "::view-transition-new(root)" },
        ),
      )
      .catch(() => {});
  };

  return (
    <Button type="button" variant="ghost" size="icon" aria-label="Toggle color theme" className={className} onClick={toggle}>
      <Sun className="size-[1.15rem] transition-transform duration-300 ease-pop dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute size-[1.15rem] rotate-90 scale-0 transition-transform duration-300 ease-pop dark:rotate-0 dark:scale-100" />
    </Button>
  );
}
