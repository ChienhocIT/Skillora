"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Banknote, ClipboardCheck, HandCoins, Layers, Ticket, UserCheck, Users } from "lucide-react";

import { Mascot } from "@/components/art";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { MetricCard } from "@/components/metric-card";
import { Button } from "@/components/ui/button";
import { adminApi } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

const jumps = [
  { href: "/admin/review-queue", label: "Review queue", detail: "Read new courses and versions", icon: ClipboardCheck },
  { href: "/admin/refunds", label: "Refunds", detail: "Decide requests, record money sent", icon: HandCoins },
  { href: "/admin/payouts", label: "Payouts", detail: "Pay instructors for a closed month", icon: Banknote },
  { href: "/admin/instructors", label: "Instructors", detail: "Approve who can sell courses", icon: UserCheck },
  { href: "/admin/users", label: "Users", detail: "Find, ban or activate accounts", icon: Users },
  { href: "/admin/coupons", label: "Coupons", detail: "Create discount codes", icon: Ticket },
  { href: "/admin/categories", label: "Categories", detail: "Sort the catalog", icon: Layers },
];

export function AdminDashboardPage() {
  const stats = useQuery({ queryKey: queryKeys.adminDashboard, queryFn: () => adminApi.dashboard() });
  const revenue = useQuery({ queryKey: queryKeys.adminRevenue, queryFn: () => adminApi.revenue() });

  if (stats.isLoading) return <PageSkeleton rows={4} />;
  if (stats.isError || !stats.data) return <ErrorState message={stats.error?.message} onRetry={() => stats.refetch()} />;

  const data = stats.data;
  const waiting = data.courses?.reviewing ?? 0;

  return (
    <>
      <section className="sticker sticker-honey relative grid items-center gap-x-6 overflow-hidden px-6 py-7 sm:grid-cols-[1fr_auto] sm:px-9">
        <div>
          <h1 className="text-3xl leading-tight font-extrabold tracking-[-0.05em] sm:text-4xl">Admin dashboard</h1>
          <p className="mt-2 max-w-[48ch] text-base leading-7">
            {waiting ? `${waiting} ${waiting === 1 ? "course waits" : "courses wait"} for your decision.` : "No course waits for you. The queue is empty."}
          </p>
          <Button asChild variant="ink" className="mt-5">
            <Link href="/admin/review-queue">Open the review queue</Link>
          </Button>
        </div>
        <Mascot who="owl" mood={waiting ? "thinking" : "sleeping"} className="-mb-10 w-44 max-sm:hidden" />
      </section>

      <div className="grid grid-cols-2 gap-4 sm:gap-5 xl:grid-cols-4">
        <MetricCard title="Users" value={data.users?.total ?? data.totalUsers ?? 0} detail={`${data.users?.active ?? 0} active`} badge="sun" />
        <MetricCard title="Courses" value={data.courses?.total ?? data.totalCourses ?? 0} detail={`${waiting} pending review`} badge="pencil" />
        <MetricCard title="Enrollments" value={data.enrollments?.total ?? 0} detail={`${data.enrollments?.completed ?? 0} finished`} badge="cup" />
        <MetricCard
          title="Revenue"
          value={formatMoney(revenue.data?.totalRevenue ?? data.revenue?.totalRevenue ?? 0, "VND")}
          detail={`${revenue.data?.totalPaidOrders ?? data.revenue?.paidOrders ?? 0} paid orders`}
          badge="mail"
        />
      </div>

      <nav aria-label="Admin tasks" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {jumps.map((jump, index) => (
          <Link key={jump.href} href={jump.href} className="course-card sticker group flex items-center gap-4 p-5">
            <span
              aria-hidden="true"
              className={cn(
                "grid size-11 shrink-0 -rotate-6 place-items-center rounded-xl border-2 border-coal text-coal transition-[rotate] duration-300 ease-pop group-hover:rotate-6",
                index % 2 ? "bg-lilac" : "bg-gold",
              )}
            >
              <jump.icon className="size-5" strokeWidth={2.4} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-extrabold">{jump.label}</span>
              <span className="block text-[13px] text-muted-foreground">{jump.detail}</span>
            </span>
            <ArrowRight aria-hidden="true" className="size-5 shrink-0 transition-transform duration-300 ease-pop group-hover:translate-x-1" />
          </Link>
        ))}
      </nav>
    </>
  );
}
