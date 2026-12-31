"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { Mascot } from "@/components/art";
import { AppShell } from "@/components/app-shell";
import { AskAiButton } from "@/components/ask-ai-button";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CourseForm } from "@/features/instructor/course-form";
import { CourseVersions } from "@/features/instructor/course-versions";
import { practiceReady, requiresReadyVideo, videoReadyForReview } from "@/features/instructor/lesson-editor";
import { ReadOnlySection, SectionCreator, SectionEditor } from "@/features/instructor/section-editor";
import { courseApi, instructorApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { Course, Section } from "@/lib/types";
import { cn } from "@/lib/utils";

function reviewChecklist(course: Course | undefined, sections: Section[]) {
  const lessons = sections
    .filter((section) => section.published !== false)
    .flatMap((section) => section.lessons ?? [])
    .filter((lesson) => lesson.published !== false);
  return [
    { label: "Title", ready: Boolean(course?.title?.trim()) },
    { label: "Description", ready: Boolean(course?.description?.trim()) },
    { label: "At least one section", ready: sections.length > 0 },
    { label: "At least one published lesson", ready: lessons.length > 0 },
    { label: "Video lessons ready", ready: lessons.filter(requiresReadyVideo).every(videoReadyForReview) },
    { label: "Quizzes and assignments added", ready: lessons.every(practiceReady) },
  ];
}

export function CourseBuilderPage({ courseId }: { courseId: number }) {
  const queryClient = useQueryClient();
  const course = useQuery({
    queryKey: queryKeys.builderCourse(courseId),
    queryFn: () => courseApi.getById(courseId),
  });
  const sectionsQuery = useQuery({
    queryKey: queryKeys.builderSections(courseId),
    queryFn: () => courseApi.getSections(courseId),
    enabled: Boolean(courseId),
  });
  const refresh = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.builderSections(courseId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.builderCourse(courseId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.instructorCoursesRoot });
  }, [courseId, queryClient]);

  const submitReview = useMutation({
    mutationFn: () => instructorApi.submitReview(courseId),
    onSuccess: () => {
      toast.success("Course sent to an admin for review");
      refresh();
    },
    onError: (error) => toast.error((error as Error).message),
  });
  const updateCourse = useMutation({
    mutationFn: (body: Record<string, unknown>) => instructorApi.updateCourse(courseId, body),
    onSuccess: () => {
      toast.success("Course details saved");
      refresh();
    },
    onError: (error) => toast.error((error as Error).message),
  });

  if (!course.data) {
    return (
      <AppShell>
        {course.isError ? <ErrorState message={course.error.message} onRetry={() => course.refetch()} /> : <PageSkeleton rows={4} />}
      </AppShell>
    );
  }

  const data = course.data;
  const sections = sectionsQuery.data ?? [];
  const checklist = reviewChecklist(data, sections);
  const readyToSubmit = checklist.every((item) => item.ready);
  const live = data.status === "PUBLISHED";
  // The backend refuses instructor edits in every other status, so reviewed content cannot change.
  const locked = data.status !== "DRAFT" && data.status !== "REJECTED";

  return (
    <AppShell>
      <PageHeader
        title={data.title}
        description={
          live
            ? "Learners can buy this course. Propose changes in the Versions tab."
            : locked
              ? "You cannot edit this course while it is under review or archived."
              : "Add sections and lessons, then send the course for review."
        }
        actions={
          <>
            <StatusBadge status={data.status} />
            {!locked ? (
              <Button disabled={!readyToSubmit || submitReview.isPending} onClick={() => submitReview.mutate()}>
                Submit Review
              </Button>
            ) : null}
          </>
        }
      />

      {data.rejectReason ? (
        <Alert variant="destructive">
          <AlertTitle>An admin asked for changes</AlertTitle>
          <AlertDescription>{data.rejectReason}</AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="curriculum" className="gap-6">
        <TabsList>
          <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
          <TabsTrigger value="metadata">Metadata</TabsTrigger>
          {live ? <TabsTrigger value="versions">Versions</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="curriculum" className="grid grid-cols-1 items-start gap-7 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="grid min-w-0 grid-cols-1 gap-6">
            {sectionsQuery.isLoading ? <Skeleton className="h-60" /> : null}
            {sectionsQuery.isError ? <ErrorState message={sectionsQuery.error.message} onRetry={() => sectionsQuery.refetch()} /> : null}
            {sectionsQuery.isSuccess && !sections.length ? (
              <EmptyState
                who="pencil"
                mood="happy"
                title="An empty page"
                message={locked ? "This course has no sections." : "Add your first section below. Lessons go inside it."}
              />
            ) : null}
            {sections.map((section) =>
              locked ? <ReadOnlySection key={section.id} section={section} /> : <SectionEditor key={section.id} section={section} onChanged={refresh} />,
            )}
            {!locked && sectionsQuery.isSuccess ? <SectionCreator courseId={courseId} sections={sections} onChanged={refresh} /> : null}
          </div>

          <aside className="grid gap-6 max-xl:row-start-1 xl:sticky xl:top-8">
            {locked ? (
              <div className="note p-5">
                <h2 className="text-lg font-extrabold">{live ? "Course is Live" : "Course is Locked"}</h2>
                <p className="mt-1.5 text-[15px] leading-6">
                  {live ? "Lessons stay as they are while learners take the course." : "You can read the lessons here until the review ends."}
                </p>
              </div>
            ) : (
              <div className="note rotate-[0.8deg] p-5 max-xl:rotate-0">
                <div className="flex items-end justify-between gap-2">
                  <h2 className="text-lg leading-tight font-extrabold">{readyToSubmit ? "Ready for review" : "Before you submit"}</h2>
                  <Mascot who="owl" mood={readyToSubmit ? "celebrating" : "thinking"} className="-mt-9 w-20 shrink-0" />
                </div>
                <ul className="mt-3 grid gap-2.5">
                  {checklist.map((item) => (
                    <li key={item.label} className="flex items-center gap-3 text-[15px] font-medium">
                      <span
                        aria-hidden="true"
                        className={cn("grid size-6 shrink-0 place-items-center rounded-lg border-2 border-coal", item.ready ? "bg-mint" : "bg-white")}
                      >
                        {item.ready ? <Check className="size-4 animate-stick text-coal" strokeWidth={3.4} /> : null}
                      </span>
                      <span className="flex-1">{item.label}</span>
                      <span className="sr-only">{item.ready ? "done" : "to do"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <AiDrafts courseId={courseId} courseTitle={data.title} />
          </aside>
        </TabsContent>

        <TabsContent value="metadata">
          {locked ? (
            <p className="note p-5">
              {live ? "Propose a new title, description or cover in the Versions tab." : "You can change these details again after the review."}
            </p>
          ) : (
            <Card className="max-w-4xl">
              <CardContent>
                <CourseForm course={data} submitLabel="Save details" pending={updateCourse.isPending} onSubmit={(body) => updateCourse.mutate(body)} />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {live ? (
          <TabsContent value="versions">
            <CourseVersions courseId={courseId} />
          </TabsContent>
        ) : null}
      </Tabs>
    </AppShell>
  );
}

function AiDrafts({ courseId, courseTitle }: { courseId: number; courseTitle: string }) {
  const drafts = [
    ["Course outline", `Draft a short course outline for "${courseTitle}" with the goal of each section and ideas for lessons.`],
    ["Quiz questions", `Suggest quiz questions for "${courseTitle}" with answer options and a short explanation for each answer.`],
    ["Assignment brief", `Write an assignment brief for "${courseTitle}" with the goal, what to hand in, how it is graded and common mistakes.`],
  ];

  return (
    <Card size="sm" className="max-xl:hidden">
      <CardHeader>
        <CardTitle>
          <h2>Ask AI for a draft</h2>
        </CardTitle>
        <CardDescription>It opens in chat. Copy what you like into your course.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2.5">
        {drafts.map(([label, prompt]) => (
          <AskAiButton key={label} className="justify-start" courseId={courseId} label={label} prompt={prompt} />
        ))}
      </CardContent>
    </Card>
  );
}
