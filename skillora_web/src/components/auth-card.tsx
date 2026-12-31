import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Doodle, Mascot, StickerBadge, type Character, type MascotMood } from "@/components/art";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export function AuthCard({
  title,
  description,
  children,
  footer,
  who = "pencil",
  mood = "happy",
  greeting = "Your next chapter starts here.",
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  who?: Character;
  mood?: MascotMood;
  greeting?: string;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="border-b-2 border-stroke bg-card">
        <div className="wrap flex h-[4.2rem] items-center gap-1 md:h-[5.1rem]">
          <BrandLogo href="/" className="mr-auto" />
          <ThemeToggle />
          <Button asChild variant="ghost" className="px-3">
            <Link href="/">
              <ArrowLeft aria-hidden="true" /> <span className="max-sm:sr-only">All courses</span>
            </Link>
          </Button>
        </div>
      </header>
      <main id="main-content" className="wrap flex flex-1 items-start justify-center py-6 md:items-center md:py-12">
        <div className="no-peek sticker grid w-full max-w-[980px] md:grid-cols-2">
          <aside
            aria-hidden="true"
            className="sticker-gold relative isolate flex items-center gap-3 overflow-hidden rounded-t-[16px] border-b-2 border-stroke bg-[#ffdc68] px-4 py-2 md:flex-col md:justify-center md:rounded-l-[19px] md:rounded-tr-none md:border-r-2 md:border-b-0 md:p-9 md:text-center"
          >
            <StickerBadge kind="plane" color="#fff" className="absolute top-[9%] left-[9%] w-[16%] -rotate-6 max-md:hidden" />
            <Doodle kind="heart" color="#ff6b6b" className="absolute top-[13%] right-[9%] w-[11%] max-md:hidden" />
            <Mascot who={who} mood={mood} className="w-28 md:w-[78%] md:max-w-[19rem]" />
            <p className="text-lg leading-tight font-extrabold tracking-[-0.035em] md:mt-5 md:text-[1.7rem]">{greeting}</p>
          </aside>
          <section className="min-w-0 p-6 md:p-10">
            <h1 className="text-3xl leading-tight font-extrabold tracking-[-0.045em]">{title}</h1>
            <p className="mt-2 mb-6 text-[15px] leading-6 text-muted-foreground">{description}</p>
            <noscript>
              <p className="mb-4 text-sm text-destructive">Enable JavaScript in your browser to use this form.</p>
            </noscript>
            <div className="grid gap-5">{children}</div>
            {footer ? <div className="dashed-rule mt-6 pt-5 text-sm leading-6 text-muted-foreground">{footer}</div> : null}
          </section>
        </div>
      </main>
    </div>
  );
}
