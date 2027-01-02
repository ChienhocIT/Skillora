"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { PageSkeleton, StateCard } from "@/components/data-state";
import { Button } from "@/components/ui/button";
import { authApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { UserRole } from "@/lib/types";

type RoleGuardProps = {
  roles: UserRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
};

export function RoleGuard({ roles, children, fallback }: RoleGuardProps) {
  const { data: user, isLoading } = useQuery({
    queryKey: queryKeys.me,
    queryFn: () => authApi.me(),
    retry: false,
  });

  if (isLoading) {
    return <PageSkeleton rows={4} />;
  }

  const hasRole = user?.roles?.some((role) => roles.includes(role));

  if (!hasRole) {
    return fallback ?? (
      <StateCard
        as="h2"
        who="owl"
        mood="surprised"
        title="Access denied"
        message="Your account can't open this page. Sign in with another account, or go back to the catalog."
        action={
          <Button asChild variant="outline">
            <Link href="/">Browse courses</Link>
          </Button>
        }
      />
    );
  }

  return <>{children}</>;
}
