"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ErrorState } from "@/components/data-state";
import { Field } from "@/components/field";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { instructorApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { CourseVersion } from "@/lib/types";

/** Changes to a published course: the instructor drafts a version, an admin approves it. */
export function CourseVersions({ courseId }: { courseId: number }) {
  const queryClient = useQueryClient();
  const versions = useQuery({
    queryKey: queryKeys.courseVersions(courseId),
    queryFn: () => instructorApi.getVersions(courseId, { page: 0, size: 50 }),
  });
  const create = useMutation({
    mutationFn: () => instructorApi.createVersion(courseId),
    onSuccess: () => {
      toast.success("Version draft created");
      queryClient.invalidateQueries({ queryKey: queryKeys.courseVersions(courseId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.builderCourse(courseId) });
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const list = versions.data?.content ?? [];
  const open = list.some((version) => version.status === "DRAFT" || version.status === "REVIEWING");
  const draft = list.find((version) => version.status === "DRAFT");

  return (
    <div className="grid gap-7">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Change a published course</h2>
          </CardTitle>
          <CardDescription className="max-w-[65ch] leading-6">
            Learners keep seeing the current text until an admin approves your new version. You can change the title, subtitle, description and cover.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          {versions.isLoading ? <Skeleton className="h-24" /> : null}
          {versions.isError ? <ErrorState message={versions.error.message} onRetry={() => versions.refetch()} /> : null}
          {versions.isSuccess && !open ? (
            <Button className="w-fit" disabled={create.isPending} onClick={() => create.mutate()}>
              Start a new version
            </Button>
          ) : null}
          {open && !draft ? <p className="note">A version is waiting for an admin. You can start another one after the review.</p> : null}
          {draft ? <VersionForm key={draft.id} courseId={courseId} version={draft} /> : null}
        </CardContent>
      </Card>

      {versions.isSuccess ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Earlier versions</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!list.length ? <p className="text-muted-foreground">You have not proposed any changes yet.</p> : null}
            <ul>
              {list.map((version) => (
                <li key={version.id} className="dashed-rule flex items-start justify-between gap-4 py-4 first:border-t-0 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-extrabold">
                      Version {version.versionNumber}: {version.title ?? "Untitled"}
                    </p>
                    <p className="text-[13px] text-muted-foreground">Updated {formatDate(version.updatedAt)}</p>
                    {version.rejectReason && version.status === "REJECTED" ? <p className="mt-1.5 font-medium text-destructive">Reason: {version.rejectReason}</p> : null}
                  </div>
                  <StatusBadge status={version.status} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function VersionForm({ courseId, version }: { courseId: number; version: CourseVersion }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = React.useState(version.title ?? "");
  const [subtitle, setSubtitle] = React.useState(version.subtitle ?? "");
  const [description, setDescription] = React.useState(version.description ?? "");
  const [thumbnailUrl, setThumbnailUrl] = React.useState(version.thumbnailUrl ?? "");

  const saveDraft = () =>
    instructorApi.updateVersion(courseId, version.id, {
      title: title.trim(),
      subtitle: subtitle.trim(),
      description: description.trim(),
      thumbnailUrl: thumbnailUrl.trim() || undefined,
    });
  const settle = (message: string) => () => {
    toast.success(message);
    queryClient.invalidateQueries({ queryKey: queryKeys.courseVersions(courseId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.builderCourse(courseId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.adminCourseVersions });
  };
  const save = useMutation<unknown, Error>({ mutationFn: saveDraft, onSuccess: settle("Version draft saved"), onError: (error) => toast.error(error.message) });
  // Save first, so the admin reviews what is on the screen.
  const submit = useMutation<unknown, Error>({
    mutationFn: async () => {
      await saveDraft();
      return instructorApi.submitVersion(courseId, version.id);
    },
    onSuccess: settle("Version sent for review"),
    onError: (error) => toast.error(error.message),
  });
  const blocked = !title.trim() || save.isPending || submit.isPending;

  return (
    <form
      className="dashed-rule grid gap-5 pt-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate();
      }}
    >
      <Field label="Title">{(control) => <Input {...control} value={title} onChange={(event) => setTitle(event.target.value)} />}</Field>
      <Field label="Subtitle">{(control) => <Input {...control} value={subtitle} onChange={(event) => setSubtitle(event.target.value)} />}</Field>
      <Field label="Description">
        {(control) => <Textarea {...control} rows={5} value={description} onChange={(event) => setDescription(event.target.value)} />}
      </Field>
      <Field label="Cover image link">
        {(control) => <Input {...control} type="url" value={thumbnailUrl} onChange={(event) => setThumbnailUrl(event.target.value)} />}
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={blocked}>
          Submit version
        </Button>
        <Button type="button" variant="outline" onClick={() => save.mutate()} disabled={blocked}>
          Save draft
        </Button>
      </div>
    </form>
  );
}
