"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CurriculumList } from "@/features/admin/course-actions";
import { CourseTable } from "@/features/admin/courses-page";
import { adminApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { CourseVersion } from "@/lib/types";

type Snapshot = Partial<Pick<CourseVersion, "title" | "subtitle" | "description" | "thumbnailUrl">> & {
  sections?: React.ComponentProps<typeof CurriculumList>["sections"];
};

function parseSnapshot(json?: string | null): Snapshot {
  try {
    return (json && (JSON.parse(json) as Snapshot)) || {};
  } catch {
    return {};
  }
}

export function ReviewQueuePage() {
  const [coursePage, setCoursePage] = React.useState(0);
  const [versionPage, setVersionPage] = React.useState(0);
  const courses = useQuery({
    queryKey: [...queryKeys.adminCourses("REVIEWING"), coursePage],
    queryFn: () => adminApi.courses({ status: "REVIEWING", page: coursePage, size: 20 }),
  });
  const versions = useQuery({
    queryKey: [...queryKeys.adminCourseVersions, versionPage],
    queryFn: () => adminApi.courseVersions({ page: versionPage, size: 20 }),
  });
  const count = (total?: number) => (total ? ` (${total})` : "");

  return (
    <>
      <PageHeader title="Review queue" description="New courses, and changes to courses already on sale." />
      <Tabs defaultValue="courses" className="gap-5">
        <TabsList>
          <TabsTrigger value="courses">Courses{count(courses.data?.totalElements)}</TabsTrigger>
          <TabsTrigger value="versions">Versions{count(versions.data?.totalElements)}</TabsTrigger>
        </TabsList>
        <TabsContent value="courses">
          {courses.isLoading ? <PageSkeleton rows={4} /> : null}
          {courses.isError ? <ErrorState message={courses.error.message} onRetry={() => courses.refetch()} /> : null}
          {courses.isSuccess && !courses.data.content.length ? (
            <EmptyState mood="sleeping" title="All courses are reviewed" message="New ones show up here when an instructor submits them." />
          ) : null}
          {courses.data?.content.length ? <CourseTable courses={courses.data.content} /> : null}
          {courses.data ? <Pager page={courses.data} onPageChange={setCoursePage} /> : null}
        </TabsContent>
        <TabsContent value="versions">
          {versions.isLoading ? <PageSkeleton rows={4} /> : null}
          {versions.isError ? <ErrorState message={versions.error.message} onRetry={() => versions.refetch()} /> : null}
          {versions.isSuccess && !versions.data.content.length ? (
            <EmptyState mood="sleeping" title="All versions are reviewed" message="Changes to published courses show up here." />
          ) : null}
          <div className="grid gap-5">
            {versions.data?.content.map((version) => (
              <VersionCard key={version.id} version={version} />
            ))}
          </div>
          {versions.data ? <Pager page={versions.data} onPageChange={setVersionPage} /> : null}
        </TabsContent>
      </Tabs>
    </>
  );
}

function VersionCard({ version }: { version: CourseVersion }) {
  const queryClient = useQueryClient();
  const settle = (message: string) => () => {
    toast.success(message);
    for (const queryKey of [queryKeys.adminCourseVersions, queryKeys.adminCoursesRoot, queryKeys.adminDashboard, queryKeys.auditLogsRoot]) {
      queryClient.invalidateQueries({ queryKey });
    }
  };
  const approve = useMutation<unknown, Error>({
    mutationFn: () => adminApi.approveVersion(version.courseId, version.id),
    onSuccess: settle("The course now shows this version"),
    onError: (error) => toast.error(error.message),
  });
  const reject = useMutation<unknown, Error, string>({
    mutationFn: (reason) => adminApi.rejectVersion(version.courseId, version.id, reason),
    onSuccess: settle("Version sent back to its instructor"),
    onError: (error) => toast.error(error.message),
  });
  const pending = approve.isPending || reject.isPending;

  return (
    <article className="sticker flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="text-lg leading-snug font-extrabold">{version.title ?? `Course ${version.courseId}`}</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Version {version.versionNumber}, sent {formatDate(version.updatedAt)}
        </p>
        {version.subtitle ? <p className="mt-1.5">{version.subtitle}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <VersionDialog version={version} />
        <ConfirmActionDialog
          title={`Approve version ${version.versionNumber}?`}
          description="Learners see the new title, subtitle, description and cover right away."
          confirmLabel="Approve and publish"
          onConfirm={() => approve.mutate()}
          trigger={
            <Button size="sm" disabled={pending}>
              Approve
            </Button>
          }
        />
        <ReasonDialog
          title={`Reject version ${version.versionNumber}`}
          description="The instructor sees this reason. The course stays as it is."
          placeholder="What should the instructor change?"
          onConfirm={(reason) => reject.mutate(reason)}
          disabled={pending}
        />
      </div>
    </article>
  );
}

const compared = [
  ["Title", "title"],
  ["Subtitle", "subtitle"],
  ["Description", "description"],
  ["Cover link", "thumbnailUrl"],
] as const;

function VersionDialog({ version }: { version: CourseVersion }) {
  const [open, setOpen] = React.useState(false);
  const detail = useQuery({
    queryKey: queryKeys.adminCourseDetail(version.courseId),
    queryFn: () => adminApi.courseDetail(version.courseId),
    enabled: open,
  });
  const snapshot = parseSnapshot(open ? version.snapshotJson : null);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Compare
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Version {version.versionNumber}</DialogTitle>
          <DialogDescription>Approving changes these four fields. The lessons below are only for reading.</DialogDescription>
        </DialogHeader>
        {detail.isLoading ? <Skeleton className="h-48" /> : null}
        {detail.isError ? <ErrorState message={detail.error.message} onRetry={() => detail.refetch()} /> : null}
        {detail.data ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Field</TableHead>
                <TableHead className="w-2/5">Now</TableHead>
                <TableHead className="w-2/5">New version</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {compared.map(([label, key]) => {
                const now = detail.data.course[key] || "";
                const next = version[key] ?? snapshot[key] ?? "";
                return (
                  <TableRow key={key} className="align-top">
                    <TableCell className="font-extrabold">{label}</TableCell>
                    <TableCell className="whitespace-pre-wrap [overflow-wrap:anywhere]">{now || "Empty"}</TableCell>
                    <TableCell className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {next === now ? (
                        <span className="text-muted-foreground">No change</span>
                      ) : (
                        <span className="rounded-md bg-mint-soft box-decoration-clone px-1.5 py-0.5 text-coal">{next || "Empty"}</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : null}
        {snapshot.sections ? <CurriculumList sections={snapshot.sections} /> : null}
      </DialogContent>
    </Dialog>
  );
}
