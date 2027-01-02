"use client";

import Link from "next/link";
import { LogOut } from "lucide-react";

import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/hooks/use-sign-out";
import type { User, UserRole } from "@/lib/types";

const links: { href: string; label: string; role?: UserRole }[] = [
  { href: "/dashboard", label: "My learning", role: "STUDENT" },
  { href: "/wishlist", label: "Wishlist", role: "STUDENT" },
  { href: "/orders", label: "Orders", role: "STUDENT" },
  { href: "/instructor", label: "Instructor workspace", role: "INSTRUCTOR" },
  { href: "/admin", label: "Administration", role: "ADMIN" },
  { href: "/chat", label: "Skillora AI" },
  { href: "/notifications", label: "Notifications" },
  { href: "/profile", label: "Profile" },
];

export function UserMenu({ user }: { user: User }) {
  const signOut = useSignOut();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={user.fullName} className="rounded-full hover:bg-transparent">
          <UserAvatar name={user.fullName} src={user.avatarUrl} className="size-10 text-sm" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="w-60">
        <DropdownMenuLabel className="text-foreground">
          <span className="block truncate text-sm">{user.fullName}</span>
          <span className="block truncate font-medium text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {links
          .filter((link) => !link.role || user.roles?.includes(link.role))
          .map((link) => (
            <DropdownMenuItem asChild key={link.href}>
              <Link href={link.href}>{link.label}</Link>
            </DropdownMenuItem>
          ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => signOut.mutate()}>
          <LogOut aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
