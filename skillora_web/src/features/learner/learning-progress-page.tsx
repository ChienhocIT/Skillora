"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, FileCheck2, HelpCircle, Play } from "lucide-react";

import { Mascot } from "@/components/art";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { courseApi, learnerApi } from "@/lib/api";
import { formatDuration, percent } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { LessonSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

type Row = Pick<LessonSummary, "id" | "title" | "durationSeconds" | "quizId" | "assignmentId">;

export function LearningProgressPage({ enrollmentId }: { enrollmentId: number }) {
  const progress = useQuery({
    queryKey: queryKeys.enrollmentProgress(enrollmentId),
    queryFn: () => learnerApi.enrollmentProgress(enrollmentId),
  });
  const enrollments = useQuery({
    queryKey: queryKeys.enrollments("me", { page: 0, size: 100 }),
    queryFn: () => learnerApi.enrollments({ page: 0, size: 100 }),
  });
  const enrollment = enrollments.data?.content.find((item) => item.id === enrollmentId);
  const sections = useQuery({
    queryKey: queryKeys.sections(enrollment?.courseId),
    queryFn: () => courseApi.getSections(enrollment!.courseId),
    enabled: Boolean(enrollment?.courseId),
    retry: false,
  });

  const lessons = progress.data ?? [];
  const done = new Set(lessons.filter((item) => item.completed).map((item) => item.lessonId));
  // Older enrollments may fall outside the first 100: show the lessons without their sections then.
  const groups: { id: number; title: string; lessons: Row[] }[] = sections.data?.length
    ? sections.data.map((section) => ({ id: section.id, title: section.title, lessons: section.lessons ?? [] }))
    : lessons.length
      ? [
          {
            id: 0,
            title: "Lessons",
            lessons: lessons.map((item) => ({ id: item.lessonId, title: item.lessonTitle ?? "Lesson", durationSeconds: item.totalDurationSeconds })),
          },
        ]
      : [];
  const nextLesson = groups.flatMap((group) => group.lessons).find((lesson) => !done.has(lesson.id));
  const completion = lessons.length ? (done.size / lessons.length) * 100 : 0;
  const error = progress.error ?? enrollments.error;
  const waiting = progress.isLoading || enrollments.isLoading || sections.isLoading;

  return (
    <AppShell>
      <Button asChild variant="link" size="sm" className="w-fit px-0">
        <Link href="/dashboard">
          <ArrowLeft aria-hidden="true" /> Learning dashboard
        </Link>
      </Button>
      <PageHeader title="Course progress" description={enrollment?.courseTitle} />

      {waiting && !error ? <PageSkeleton rows={5} /> : null}
      {error ? (
        <ErrorState
          message={error.message}
          onRetry={() => {
            progress.refetch();
            enrollments.refetch();
          }}
        />
      ) : null}

      {!waiting && progress.isSuccess && lessons.length === 0 ? (
        <EmptyState title="No lessons yet" message="The instructor has not published a lesson in this course. Check back soon." />
      ) : null}

      {!waiting && !error && groups.length ? (
        <>
          <section aria-label="Your progress" className="sticker sticker-honey flex flex-wrap items-center gap-x-6 gap-y-4 p-5">
            <Mascot who="pencil" mood={nextLesson ? "happy" : "celebrating"} className="w-24" />
            <div className="min-w-0 flex-1 basis-60">
              <p className="text-lg font-extrabold">
                {done.size} of {lessons.length} lessons done
              </p>
              <Progress value={completion} aria-label="Course progress" className="mt-2.5" />
              <p className="mt-1.5 text-[13px] font-medium text-muted-foreground">{percent(completion)} complete</p>
            </div>
            {nextLesson ? (
              <Button asChild size="lg" variant="ink" className="max-sm:w-full">
                <Link href={`/learn/${enrollmentId}/lessons/${nextLesson.id}`}>
                  <Play aria-hidden="true" /> {done.size ? "Next lesson" : "Start course"}
                </Link>
              </Button>
            ) : null}
          </section>

          {groups.map((group) => (
            <Card key={group.id}>
              <CardHeader>
                <CardTitle>
                  <h2>{group.title}</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {group.lessons.length ? (
                  <ol className="grid">
                    {group.lessons.map((lesson, index) => {
                      const completed = done.has(lesson.id);
                      return (
                        <li key={lesson.id} className="dashed-rule flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5 first:border-t-0 first:pt-0 last:pb-0">
                          <span className={cn("coin", completed && "bg-mint text-coal")}>
                            {completed ? <Check aria-hidden="true" className="size-4" strokeWidth={3.4} /> : index + 1}
                          </span>
                          <div className="min-w-0 flex-1 basis-40">
                            <p className="text-[15px] leading-snug font-extrabold">{lesson.title}</p>
                            <p className="text-[13px] text-muted-foreground">
                              {formatDuration(lesson.durationSeconds)}
                              {completed ? <span className="sr-only">, completed</span> : null}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {lesson.quizId ? (
                              <Button asChild size="sm" variant="secondary">
                                <Link href={`/quizzes/${lesson.quizId}`}>
                                  <HelpCircle aria-hidden="true" /> Quiz
                                </Link>
                              </Button>
                            ) : null}
                            {lesson.assignmentId ? (
                              <Button asChild size="sm" variant="secondary">
                                <Link href={`/assignments/${lesson.assignmentId}`}>
                                  <FileCheck2 aria-hidden="true" /> Assignment
                                </Link>
                              </Button>
                            ) : null}
                            <Button asChild size="sm" variant={completed ? "outline" : "default"}>
                              <Link href={`/learn/${enrollmentId}/lessons/${lesson.id}`} aria-label={`${completed ? "Review" : "Start"} ${lesson.title}`}>
                                {completed ? "Review" : "Start"}
                              </Link>
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="text-muted-foreground">No lessons in this section yet.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </>
      ) : null}
    </AppShell>
  );
}
