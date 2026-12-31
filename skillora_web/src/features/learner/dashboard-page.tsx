"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { CourseThumbnail } from "@/components/course-thumbnail";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { MetricCard } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CertificateDialog } from "@/features/learner/certificate-dialog";
import { emptyPage, learnerApi } from "@/lib/api";
import { PAGE_SIZE } from "@/lib/config";
import { percent } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { Enrollment } from "@/lib/types";

function EnrollmentCard({ enrollment }: { enrollment: Enrollment }) {
  const progress = Number(enrollment.progressPercent ?? 0);
  const completed = enrollment.status === "COMPLETED";
  const title = enrollment.courseTitle ?? "Course";

  return (
    <article className="course-card sticker flex flex-col overflow-hidden sm:flex-row">
      <div className="relative aspect-2/1 shrink-0 overflow-hidden border-stroke bg-muted max-sm:border-b-2 sm:aspect-auto sm:w-[34%] sm:border-r-2">
        <CourseThumbnail src={enrollment.courseThumbnailUrl} title={title} sizes="(min-width: 640px) 190px, 92vw" className="course-card-image" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="line-clamp-2 text-lg leading-snug font-extrabold">{title}</h2>
            {enrollment.instructorName ? <p className="mt-0.5 text-[13px] text-muted-foreground">{enrollment.instructorName}</p> : null}
          </div>
          <StatusBadge status={enrollment.status} className="shrink-0" />
        </div>
        <div className="mt-auto grid gap-1.5">
          <Progress value={progress} aria-label={`${title}: progress`} />
          <p className="text-[13px] font-medium text-muted-foreground">{percent(progress)} complete</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild size="sm">
            <Link href={`/learn/${enrollment.id}`}>
              <Play aria-hidden="true" /> {completed ? "Review" : progress > 0 ? "Resume" : "Start"}
            </Link>
          </Button>
          {completed ? <CertificateDialog enrollmentId={enrollment.id} /> : null}
        </div>
      </div>
    </article>
  );
}

export function LearnerDashboardPage() {
  const [pageIndex, setPageIndex] = React.useState(0);
  const filters = { page: pageIndex, size: PAGE_SIZE };
  const dashboard = useQuery({
    queryKey: queryKeys.learningDashboard,
    queryFn: () => learnerApi.dashboard(),
  });
  const enrollments = useQuery({
    queryKey: queryKeys.enrollments("me", filters),
    queryFn: () => learnerApi.enrollments(filters),
  });

  const page = enrollments.data ?? emptyPage<Enrollment>();
  const error = enrollments.error ?? dashboard.error;

  return (
    <AppShell>
      <PageHeader title="Learning dashboard" description="Pick a course and carry on where you stopped." />

      {!error && (enrollments.isLoading || dashboard.isLoading) ? <PageSkeleton rows={4} /> : null}
      {error ? (
        <ErrorState
          message={error.message}
          onRetry={() => {
            enrollments.refetch();
            dashboard.refetch();
          }}
        />
      ) : null}

      {enrollments.isSuccess && dashboard.isSuccess ? (
        <>
          <div className="grid grid-cols-3 gap-3 sm:gap-5">
            <MetricCard title="Active courses" value={dashboard.data.inProgress ?? 0} badge="flame" color="#ff6b6b" />
            <MetricCard title="Completed" value={dashboard.data.completed ?? 0} badge="cup" color="#3ddc97" />
            <MetricCard title="Total enrolled" value={dashboard.data.totalEnrolled ?? page.totalElements} badge="pencil" color="#ffd23f" />
          </div>

          {page.content.length === 0 ? (
            <EmptyState
              who="bulb"
              mood="surprised"
              title="No courses here yet"
              message="Find something you want to be good at. Your courses and progress show up here."
              action={
                <Button asChild>
                  <Link href="/">Browse courses</Link>
                </Button>
              }
            />
          ) : (
            <div>
              <div className="grid gap-6 lg:grid-cols-2">
                {page.content.map((enrollment) => (
                  <EnrollmentCard key={enrollment.id} enrollment={enrollment} />
                ))}
              </div>
              <Pager page={page} onPageChange={setPageIndex} />
            </div>
          )}
        </>
      ) : null}
    </AppShell>
  );
}
