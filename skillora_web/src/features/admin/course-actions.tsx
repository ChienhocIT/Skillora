"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AskAiButton } from "@/components/ask-ai-button";
import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { ErrorState } from "@/components/data-state";
import { ReasonDialog } from "@/components/reason-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/api";
import { formatLevel, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { AdminCourse } from "@/lib/types";

/** Preview a course and, while it is in review, approve or reject it. */
export function CourseActions({ course }: { course: AdminCourse }) {
  const queryClient = useQueryClient();
  const settle = (message: string) => () => {
    toast.success(message);
    for (const queryKey of [queryKeys.adminCoursesRoot, queryKeys.adminDashboard, queryKeys.adminRevenue, queryKeys.auditLogsRoot]) {
      queryClient.invalidateQueries({ queryKey });
    }
  };
  const approve = useMutation<unknown, Error>({
    mutationFn: () => adminApi.approveCourse(course.id),
    onSuccess: settle("Course approved and published"),
    onError: (error) => toast.error(error.message),
  });
  const reject = useMutation<unknown, Error, string>({
    mutationFn: (reason) => adminApi.rejectCourse(course.id, reason),
    onSuccess: settle("Course sent back to its instructor"),
    onError: (error) => toast.error(error.message),
  });
  const pending = approve.isPending || reject.isPending;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <CoursePreviewDialog courseId={course.id} />
      {course.status === "REVIEWING" ? (
        <>
          <ConfirmActionDialog
            title="Approve this course?"
            description={`"${course.title}" goes on sale in the catalog right away.`}
            confirmLabel="Approve and publish"
            onConfirm={() => approve.mutate()}
            trigger={
              <Button size="sm" disabled={pending}>
                Approve
              </Button>
            }
          />
          <ReasonDialog
            title={`Reject "${course.title}"`}
            description="The instructor sees this reason and can send the course again."
            placeholder="What should the instructor change?"
            onConfirm={(reason) => reject.mutate(reason)}
            disabled={pending}
          />
        </>
      ) : null}
    </div>
  );
}

function CoursePreviewDialog({ courseId }: { courseId: number }) {
  const [open, setOpen] = React.useState(false);
  const detail = useQuery({
    queryKey: queryKeys.adminCourseDetail(courseId),
    queryFn: () => adminApi.courseDetail(courseId),
    enabled: open,
  });
  const course = detail.data?.course;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Preview
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{course?.title ?? "Course preview"}</DialogTitle>
          <DialogDescription>{course?.subtitle ?? "What the instructor sent."}</DialogDescription>
        </DialogHeader>
        {detail.isLoading ? <Skeleton className="h-60" /> : null}
        {detail.isError ? <ErrorState message={detail.error.message} onRetry={() => detail.refetch()} /> : null}
        {detail.data && course ? (
          <div className="grid gap-5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={course.status} />
              {course.level ? <span className="font-medium">{formatLevel(course.level)}</span> : null}
              <span className="font-extrabold">{formatMoney(course.price, course.currency)}</span>
              <AskAiButton
                className="ml-auto"
                courseId={courseId}
                label="Ask AI to review this course"
                prompt={`Review the course "${course.title}" for approval readiness. Focus on curriculum completeness, learner clarity, unpublished content flags, and policy risks. Do not include user, payment, or audit-log personal data.`}
              />
            </div>
            <p className="max-w-[70ch] text-[15px] leading-7 whitespace-pre-wrap">{course.description}</p>
            <CurriculumList sections={detail.data.sections} />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

type PreviewSection = {
  id?: number;
  title?: string | null;
  published?: boolean;
  lessons?: Array<{
    id?: number;
    title?: string | null;
    preview?: boolean;
    published?: boolean;
    quizId?: number | null;
    assignmentId?: number | null;
  }>;
};

export function CurriculumList({ sections }: { sections: PreviewSection[] }) {
  if (!sections.length) return <p className="text-muted-foreground">This course has no sections yet.</p>;
  return (
    <div className="grid gap-4">
      {sections.map((section, index) => (
        <section key={section.id ?? index} className="rounded-2xl border-2 border-stroke px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-extrabold">{section.title || `Section ${index + 1}`}</h3>
            <StatusBadge status={section.published ? "PUBLISHED" : "DRAFT"} />
          </div>
          <ul className="mt-2">
            {section.lessons?.map((lesson, lessonIndex) => (
              <li key={lesson.id ?? lessonIndex} className="dashed-rule flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0">{lesson.title || `Lesson ${lessonIndex + 1}`}</span>
                <span className="flex flex-wrap gap-1.5">
                  {lesson.preview ? <Badge variant="outline">Preview</Badge> : null}
                  {lesson.quizId ? <Badge variant="lilac">Quiz</Badge> : null}
                  {lesson.assignmentId ? <Badge variant="sky">Assignment</Badge> : null}
                  {lesson.published === false ? <Badge variant="secondary">Hidden</Badge> : null}
                </span>
              </li>
            ))}
          </ul>
          {!section.lessons?.length ? <p className="mt-1 text-muted-foreground">No lessons in this section.</p> : null}
        </section>
      ))}
    </div>
  );
}
