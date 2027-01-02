"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import {
  Banknote,
  Bell,
  BookOpen,
  Bot,
  ClipboardCheck,
  GraduationCap,
  Heart,
  Layers,
  type LucideIcon,
  Menu,
  PenLine,
  Receipt,
  ScrollText,
  Search,
  ShieldCheck,
  ShoppingCart,
  TicketPercent,
  Undo2,
  UserCheck,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { BrandLogo } from "@/components/brand-logo";
import { EmailVerificationBanner } from "@/components/email-verification-banner";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { authApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { UserRole } from "@/lib/types";

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };

const groups: { title: string; role: UserRole | null; items: NavItem[] }[] = [
  {
    title: "Learn",
    role: "STUDENT",
    items: [
      { href: "/dashboard", label: "Learning", icon: GraduationCap },
      { href: "/wishlist", label: "Wishlist", icon: Heart },
      { href: "/cart", label: "Cart", icon: ShoppingCart },
      { href: "/orders", label: "Orders", icon: Receipt },
    ],
  },
  {
    title: "Teach",
    role: "INSTRUCTOR",
    items: [
      { href: "/instructor", label: "My courses", icon: BookOpen, exact: true },
      { href: "/instructor/courses/new", label: "New course", icon: PenLine },
      { href: "/instructor/grading", label: "Grading", icon: ClipboardCheck },
      { href: "/instructor/earnings", label: "Earnings", icon: Wallet },
    ],
  },
  {
    title: "Admin",
    role: "ADMIN",
    items: [
      { href: "/admin", label: "Overview", icon: ShieldCheck, exact: true },
      { href: "/admin/review-queue", label: "Review queue", icon: ClipboardCheck },
      { href: "/admin/instructors", label: "Instructors", icon: UserCheck },
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/courses", label: "All courses", icon: BookOpen },
      { href: "/admin/categories", label: "Categories", icon: Layers },
      { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
      { href: "/admin/refunds", label: "Refunds", icon: Undo2 },
      { href: "/admin/payouts", label: "Payouts", icon: Banknote },
      { href: "/admin/audit-logs", label: "Audit logs", icon: ScrollText },
    ],
  },
  {
    title: "Skillora",
    role: null,
    items: [
      { href: "/", label: "Catalog", icon: Search, exact: true },
      { href: "/chat", label: "Skillora AI", icon: Bot },
      { href: "/profile", label: "Profile", icon: UserRound },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const { data: user } = useQuery({
    queryKey: queryKeys.me,
    queryFn: () => authApi.me(),
    retry: false,
  });

  const visibleGroups = groups.filter((group) => !group.role || user?.roles?.includes(group.role));
  const navigation = (
    <nav aria-label="Workspace" className="grid gap-5">
      {visibleGroups.map((group) => (
        <div key={group.title} className="grid gap-1">
          {visibleGroups.length > 1 ? (
            <p className="px-3 pb-0.5 text-xs font-extrabold text-muted-foreground">{group.title}</p>
          ) : null}
          {group.items.map((item) => {
            const active = pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="nav-item"
                onClick={() => setMenuOpen(false)}
              >
                <item.icon aria-hidden="true" strokeWidth={2.4} />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const place = pathname.startsWith("/admin")
    ? "Administration"
    : pathname.startsWith("/instructor")
      ? "Instructor workspace"
      : "Learning workspace";

  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[14.75rem_minmax(0,1fr)]">
      <aside className="sticky top-0 z-30 hidden h-[100dvh] overflow-y-auto border-r-2 border-stroke bg-card px-4 py-6 lg:block">
        <BrandLogo href="/" className="mb-6 ml-1.5" />
        {navigation}
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-[4.2rem] items-center gap-1 border-b-2 border-stroke bg-card px-[4%] lg:h-[4.75rem]">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open navigation">
                <Menu className="size-5" strokeWidth={2.6} />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(19rem,calc(100vw-2rem))]">
              <SheetTitle>
                <BrandLogo />
              </SheetTitle>
              <SheetDescription className="sr-only">Pages in your workspace.</SheetDescription>
              {navigation}
            </SheetContent>
          </Sheet>
          <BrandLogo size="sm" href="/" className="lg:hidden" />
          <span className="hidden text-sm font-extrabold lg:block">{place}</span>
          <div className="ml-auto flex items-center gap-0.5">
            <ThemeToggle />
            <Button asChild variant="ghost" size="icon" aria-label="Notifications">
              <Link href="/notifications">
                <Bell className="size-[1.15rem]" />
              </Link>
            </Button>
            {user ? (
              <UserMenu user={user} />
            ) : (
              <Button asChild size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
            )}
          </div>
        </header>
        <main id="main-content" className="mx-auto grid w-[min(1170px,92%)] content-start gap-7 pt-7 pb-24 lg:pt-10">
          {user?.emailVerified === false ? <EmailVerificationBanner email={user.email} /> : null}
          {children}
        </main>
      </div>
    </div>
  );
}
