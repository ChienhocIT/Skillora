"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { Bell, ChevronDown, Heart, Menu, Search, ShoppingCart, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { authApi, commerceApi, courseApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { UserRole } from "@/lib/types";

const navLinks: { href: string; label: string; roles: UserRole[] | null }[] = [
  { href: "/chat", label: "Skillora AI", roles: ["STUDENT", "INSTRUCTOR", "ADMIN"] },
  { href: "/dashboard", label: "My learning", roles: ["STUDENT"] },
  { href: "/instructor", label: "Instructor", roles: ["INSTRUCTOR"] },
  { href: "/admin", label: "Admin", roles: ["ADMIN"] },
];

function SearchField({
  label,
  placeholder,
  autoFocus,
  onSearch,
  className,
}: {
  label: string;
  placeholder: string;
  autoFocus?: boolean;
  onSearch: (value: string) => void;
  className?: string;
}) {
  return (
    <form
      role="search"
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const value = String(new FormData(event.currentTarget).get("search") ?? "").trim();
        if (value) onSearch(value);
      }}
    >
      <label className="flex h-11 items-center gap-2.5 rounded-full border-[1.8px] border-input bg-background px-4 transition-shadow focus-within:shadow-press has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring">
        <Search aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.6} />
        <input
          name="search"
          type="text"
          enterKeyHint="search"
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-label={label}
          className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none placeholder:text-muted-foreground md:text-sm"
        />
      </label>
    </form>
  );
}

export function MarketplaceHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);

  const { data: user } = useQuery({
    queryKey: queryKeys.me,
    queryFn: () => authApi.me(),
    retry: false,
  });
  const isStudent = user?.roles?.includes("STUDENT") ?? false;
  const { data: cart } = useQuery({
    queryKey: queryKeys.cart,
    queryFn: () => commerceApi.getCart(),
    retry: false,
    enabled: isStudent,
  });
  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => courseApi.categories(),
  });

  const cartCount = cart?.items?.length ?? 0;
  const links = navLinks.filter((link) => user?.roles?.some((role) => link.roles?.includes(role)));
  const current = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)) ? ("page" as const) : undefined;

  const search = (value: string) => {
    router.push(`/?search=${encodeURIComponent(value)}`);
    setMenuOpen(false);
    setSearchOpen(false);
  };

  return (
    <header className="marketplace-header sticky top-0 z-40 w-full border-b-2 border-stroke bg-card">
      <div className="wrap flex h-[4.2rem] items-center gap-1 md:h-[5.1rem] md:gap-3 lg:gap-5">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu">
              <Menu className="size-5" strokeWidth={2.6} />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[min(21rem,calc(100vw-2rem))]">
            <SheetTitle>
              <BrandLogo />
            </SheetTitle>
            <SheetDescription className="sr-only">Browse courses and open your Skillora workspace.</SheetDescription>
            <nav className="grid gap-1.5" aria-label="Main">
              {[{ href: "/", label: "Browse" }, ...links].map((link) => (
                <Link key={link.href} href={link.href} aria-current={current(link.href)} onClick={() => setMenuOpen(false)} className="nav-item">
                  {link.label}
                </Link>
              ))}
            </nav>
            <SearchField label="Search courses in menu" placeholder="Search courses" onSearch={search} />
            {categories.length ? (
              <div className="dashed-rule grid gap-1 pt-4">
                <p className="px-3 text-xs font-extrabold text-muted-foreground">Explore a subject</p>
                {categories.map((category) => (
                  <Link key={category.id} href={`/?categoryId=${category.id}`} onClick={() => setMenuOpen(false)} className="nav-item font-medium">
                    {category.name}
                  </Link>
                ))}
              </div>
            ) : null}
            <div className="dashed-rule mt-auto grid gap-3 pt-4">
              <div className="flex items-center justify-between pl-3 text-sm font-extrabold">
                Appearance <ThemeToggle />
              </div>
              {!user ? (
                <div className="grid grid-cols-2 gap-3 pb-2">
                  <Button asChild variant="outline">
                    <Link href="/login">Sign in</Link>
                  </Button>
                  <Button asChild>
                    <Link href="/register">Sign up</Link>
                  </Button>
                </div>
              ) : null}
            </div>
          </SheetContent>
        </Sheet>

        <BrandLogo size="sm" href="/" className="mr-auto md:hidden" />
        <BrandLogo href="/" className="hidden md:inline-flex" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="group/cat hidden px-3 lg:inline-flex" aria-label="Course categories">
              Courses
              <ChevronDown aria-hidden="true" className="transition-transform duration-200 group-data-open/cat:rotate-180" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>Explore a subject</DropdownMenuLabel>
            {categories.map((category) => (
              <DropdownMenuItem key={category.id} asChild>
                <Link href={`/?categoryId=${category.id}`}>{category.name}</Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/">All courses</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <SearchField
          label="Search for anything"
          placeholder="Search for anything"
          onSearch={search}
          className="hidden min-w-0 max-w-[430px] flex-1 md:block"
        />

        <nav className="ml-auto hidden items-center gap-1 xl:flex" aria-label="Your workspaces">
          {links.map((link) => (
            <Link key={link.href} href={link.href} aria-current={current(link.href)} className="nav-item whitespace-nowrap">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-0.5 max-xl:ml-auto">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Search courses"
            aria-expanded={searchOpen}
            className="md:hidden"
            onClick={() => setSearchOpen((open) => !open)}
          >
            {searchOpen ? <X /> : <Search strokeWidth={2.6} />}
          </Button>
          <ThemeToggle className="max-md:hidden" />
          {isStudent ? (
            <>
              <Button asChild variant="ghost" size="icon" aria-label="Wishlist" className="max-sm:hidden">
                <Link href="/wishlist">
                  <Heart className="size-[1.15rem]" />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="icon" aria-label={cartCount ? `Cart, ${cartCount} courses` : "Cart"}>
                <Link href="/cart" data-cart-target="" className="relative">
                  <ShoppingCart className="size-[1.15rem]" />
                  {cartCount > 0 ? (
                    <span
                      key={cartCount}
                      className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 animate-stick place-items-center rounded-full border-2 border-stroke bg-coral px-1 text-[11px] leading-none font-extrabold text-coal"
                    >
                      {cartCount}
                    </span>
                  ) : null}
                </Link>
              </Button>
            </>
          ) : null}
          {user ? (
            <>
              <Button asChild variant="ghost" size="icon" aria-label="Notifications" className="max-sm:hidden">
                <Link href="/notifications">
                  <Bell className="size-[1.15rem]" />
                </Link>
              </Button>
              <UserMenu user={user} />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" className="max-md:hidden">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm" className="ml-1">
                <Link href="/register">Sign up</Link>
              </Button>
            </>
          )}
        </div>
      </div>

      {searchOpen ? (
        <div className="wrap animate-rise pb-3 md:hidden">
          <SearchField autoFocus label="Search courses on mobile" placeholder="Search courses" onSearch={search} />
        </div>
      ) : null}
    </header>
  );
}
