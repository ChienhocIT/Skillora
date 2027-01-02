"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus, UserRound } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { StarRating } from "@/components/course-card";
import { CourseThumbnail } from "@/components/course-thumbnail";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { MetricCard } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InstructorStatusNotice } from "@/features/instructor/instructor-status-notice";
import { instructorApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

const filters = [
  ["ALL", "All"],
  ["DRAFT", "Drafts"],
  ["REVIEWING", "In review"],
  ["PUBLISHED", "Published"],
  ["REJECTED", "Needs changes"],
] as const;

export function InstructorHomePage() {
  const [status, setStatus] = React.useState<string>("ALL");
  const [page, setPage] = React.useState(0);
  const courses = useQuery({
    queryKey: queryKeys.instructorCourses({ status, page }),
    queryFn: () => instructorApi.myCourses({ status: status === "ALL" ? undefined : status, page, size: 24 }),
  });
  const counts = useQuery({ queryKey: queryKeys.instructorCourseCounts, queryFn: instructorApi.myCourseCounts });
  const total = Object.values(counts.data ?? {}).reduce((sum, value) => sum + value, 0);
  const count = (value: string) => (value === "ALL" ? total : (counts.data?.[value] ?? 0));
  const list = courses.data?.content ?? [];
  const failed = counts.isError ? counts : courses.isError ? courses : null;

  return (
    <AppShell>
      <PageHeader
        title="Instructor workspace"
        description="Write courses, send them for review and see how learners rate them."
        actions={
          <Button asChild>
            <Link href="/instructor/courses/new">
              <Plus aria-hidden="true" /> New course
            </Link>
          </Button>
        }
      />
      <InstructorStatusNotice />

      {counts.isLoading ? <PageSkeleton rows={4} /> : null}
      {failed ? <ErrorState message={failed.error?.message} onRetry={() => failed.refetch()} /> : null}
      {counts.isSuccess && !total ? (
        <EmptyState
          who="pencil"
          mood="happy"
          title="Your first course starts here"
          message="Give it a title, then add lessons one by one. Nobody sees it until you publish."
          action={
            <Button asChild>
              <Link href="/instructor/courses/new">Start a course</Link>
            </Button>
          }
        />
      ) : null}

      {total ? (
        <>
          <div className="grid grid-cols-3 gap-3 sm:gap-5">
            <MetricCard title="Courses" value={total} badge="pencil" />
            <MetricCard title="Published" value={count("PUBLISHED")} badge="sun" />
            <MetricCard title="In review" value={count("REVIEWING")} badge="mail" />
          </div>
          <Tabs
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(0);
            }}
            className="gap-6"
          >
            <TabsList>
              {filters.map(([value, label]) => (
                <TabsTrigger key={value} value={value}>
                  {label} ({count(value)})
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value={status}>
              {courses.isLoading ? <PageSkeleton rows={2} /> : null}
              {courses.isSuccess && !list.length ? <p className="py-6 text-muted-foreground">No courses here right now.</p> : null}
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {list.map((course) => (
                  <article key={course.id} className="course-card sticker relative flex flex-col">
                    <div className="relative aspect-2/1 overflow-hidden rounded-t-[19px] border-b-2 border-stroke">
                      <CourseThumbnail src={course.thumbnailUrl} title={course.title} sizes="(min-width: 1280px) 300px, (min-width: 640px) 45vw, 92vw" className="course-card-image" />
                      <StatusBadge status={course.status} className="absolute top-3 left-3 -rotate-3" />
                    </div>
                    <div className="flex flex-1 flex-col gap-3 p-5">
                      <h2 className="line-clamp-2 text-lg leading-snug font-extrabold">
                        <Link href={`/instructor/courses/${course.id}`} className="after:absolute after:inset-0 after:rounded-[inherit]">
                          {course.title}
                        </Link>
                      </h2>
                      {course.subtitle ? <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">{course.subtitle}</p> : null}
                      <div className="dashed-rule mt-auto flex items-center justify-between gap-3 pt-3 text-[13px]">
                        <StarRating rating={course.avgRating} count={course.totalReviews} />
                        <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
                          <UserRound aria-hidden="true" className="size-4" /> {(course.totalEnrollments ?? 0).toLocaleString("en-US")} learners
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </TabsContent>
          </Tabs>
          {courses.data ? <Pager page={courses.data} onPageChange={setPage} /> : null}
        </>
      ) : null}
    </AppShell>
  );
}
