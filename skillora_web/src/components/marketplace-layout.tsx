import Link from "next/link";

import { BrandLogo } from "@/components/brand-logo";
import { MarketplaceHeader } from "@/components/marketplace-header";
import { cn } from "@/lib/utils";

const footerLinks = [
  { href: "/help", label: "Help" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

/** `contained` gives the page the standard width and spacing. Turn it off for full-bleed pages. */
export function MarketplaceLayout({ children, contained = true }: { children: React.ReactNode; contained?: boolean }) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <MarketplaceHeader />
      <main id="main-content" className={cn("flex-1", contained && "wrap grid content-start gap-7 pt-7 pb-16 md:pt-9")}>
        {children}
      </main>
      <footer className="border-t-2 border-stroke bg-card">
        <div className="wrap flex flex-wrap items-center gap-x-8 gap-y-4 py-8">
          <BrandLogo href="/" />
          <nav className="flex flex-wrap gap-x-6" aria-label="Footer">
            {footerLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="py-2.5 text-sm font-extrabold decoration-gold decoration-[3px] underline-offset-4 hover:underline"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <p className="text-[13px] text-muted-foreground sm:ml-auto">
            &copy; {new Date().getFullYear()} Skillora. Learn, teach, grow.
          </p>
        </div>
      </footer>
    </div>
  );
}
