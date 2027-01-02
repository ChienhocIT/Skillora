"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronDown, FileText, HelpCircle, ClipboardPen, UploadCloud, Video } from "lucide-react";
import { toast } from "sonner";
import * as tus from "tus-js-client";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { ErrorState } from "@/components/data-state";
import { Field } from "@/components/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { LessonResources } from "@/features/instructor/lesson-resources";
import { QuizEditor } from "@/features/instructor/quiz-editor";
import { instructorApi, learnerApi } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { Lesson, Section, VideoStatus } from "@/lib/types";

export type LessonKind = "VIDEO" | "TEXT" | "QUIZ" | "ASSIGNMENT";
export type BuilderLesson = NonNullable<Section["lessons"]>[number];

export const lessonKinds: Array<{ label: string; value: LessonKind }> = [
  { label: "Video", value: "VIDEO" },
  { label: "Text", value: "TEXT" },
  { label: "Quiz", value: "QUIZ" },
  { label: "Assignment", value: "ASSIGNMENT" },
];

const kindIcon = { VIDEO: Video, TEXT: FileText, QUIZ: HelpCircle, ASSIGNMENT: ClipboardPen };

export function requiresReadyVideo(lesson: BuilderLesson) {
  return (lesson.type ?? "VIDEO") === "VIDEO" && lesson.published !== false;
}

export function videoReadyForReview(lesson: BuilderLesson) {
  return !requiresReadyVideo(lesson) || (lesson.hasVideo === true && lesson.videoStatus === "READY");
}

export function practiceReady(lesson: BuilderLesson) {
  return Boolean((lesson.type !== "QUIZ" || lesson.quizId) && (lesson.type !== "ASSIGNMENT" || lesson.assignmentId));
}

const videoLabels: Record<string, string> = { READY: "Ready", FAILED: "Failed", UPLOADING: "Uploading", PROCESSING: "Processing" };
const isProcessing = (status?: VideoStatus | null) => status === "UPLOADING" || status === "PROCESSING";

/** One lesson in the outline. Its form and its requests start when the row is first opened. */
export function LessonRow({ lesson, onChanged }: { lesson: BuilderLesson; onChanged: () => void }) {
  const ready = videoReadyForReview(lesson) && practiceReady(lesson);
  const [open, setOpen] = React.useState(!ready);
  const [opened, setOpened] = React.useState(open);
  const Icon = kindIcon[(lesson.type as LessonKind) ?? "VIDEO"] ?? Video;

  return (
    <details
      open={open}
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
        if (event.currentTarget.open) setOpened(true);
      }}
      className="fold rounded-2xl border-2 border-stroke bg-card"
    >
      <summary className="flex min-h-14 cursor-pointer items-center gap-3 rounded-[inherit] px-4 py-2.5">
        <Icon aria-hidden="true" className="size-5 shrink-0" />
        <span className="min-w-0 flex-1 truncate font-extrabold">{lesson.title}</span>
        {!ready ? <Badge variant="destructive">Not ready</Badge> : null}
        {lesson.published === false ? <Badge variant="secondary">Hidden</Badge> : null}
        <span className="text-[13px] text-muted-foreground tabular-nums max-sm:hidden">{formatDuration(lesson.durationSeconds)}</span>
        <ChevronDown aria-hidden="true" className="fold-arrow size-5 shrink-0" strokeWidth={2.6} />
      </summary>
      {opened ? <LessonLoader lesson={lesson} onChanged={onChanged} /> : null}
    </details>
  );
}

/** Saving replaces the whole lesson, so the form waits for the stored text. */
function LessonLoader({ lesson, onChanged }: { lesson: BuilderLesson; onChanged: () => void }) {
  const detail = useQuery({
    queryKey: queryKeys.lesson(lesson.id),
    queryFn: () => learnerApi.getLesson(lesson.id),
  });

  if (detail.isError && !detail.data) {
    return (
      <div className="p-4">
        <ErrorState message={detail.error.message} onRetry={() => detail.refetch()} />
      </div>
    );
  }
  if (!detail.data) return <Skeleton className="m-4 h-40" />;
  return <LessonForm lesson={lesson} detail={detail.data} refetch={detail.refetch} onChanged={onChanged} />;
}

function LessonForm({
  lesson,
  detail,
  refetch,
  onChanged,
}: {
  lesson: BuilderLesson;
  detail: Lesson;
  refetch: () => void;
  onChanged: () => void;
}) {
  const [title, setTitle] = React.useState(lesson.title);
  const [kind, setKind] = React.useState<LessonKind>((lesson.type as LessonKind) ?? "VIDEO");
  const [content, setContent] = React.useState(detail.content ?? "");
  const [duration, setDuration] = React.useState(String(lesson.durationSeconds ?? 0));
  const [order, setOrder] = React.useState(String(lesson.orderIndex ?? lesson.position ?? 0));
  const [preview, setPreview] = React.useState(Boolean(lesson.preview));
  const [published, setPublished] = React.useState(lesson.published ?? true);
  const quizId = lesson.quizId ?? detail.quizId;
  const assignmentId = lesson.assignmentId ?? detail.assignmentId;
  const refresh = () => {
    refetch();
    onChanged();
  };

  const save = useMutation<unknown, Error>({
    mutationFn: () =>
      instructorApi.updateLesson(lesson.id, {
        title: title.trim(),
        type: kind,
        content: content.trim() || undefined,
        durationSeconds: Number(duration),
        preview,
        published,
        orderIndex: Number(order),
      }),
    onSuccess: () => {
      toast.success("Lesson updated");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });
  const remove = useMutation<unknown, Error>({
    mutationFn: () => instructorApi.deleteLesson(lesson.id),
    onSuccess: () => {
      toast.success("Lesson deleted");
      onChanged();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="grid grid-cols-1 gap-5 border-t-2 border-stroke p-4 sm:p-5">
      <Field label="Lesson title">
        {(control) => <Input {...control} value={title} onChange={(event) => setTitle(event.target.value)} />}
      </Field>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <Field label="Type" className="max-md:col-span-2">
          {(control) => (
            <Select value={kind} onValueChange={(value) => setKind(value as LessonKind)}>
              <SelectTrigger {...control} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {lessonKinds.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field label="Length (seconds)">
          {(control) => <Input {...control} type="number" min="0" value={duration} onChange={(event) => setDuration(event.target.value)} />}
        </Field>
        <Field label="Position">
          {(control) => <Input {...control} type="number" min="0" value={order} onChange={(event) => setOrder(event.target.value)} />}
        </Field>
      </div>
      <Field label="Lesson text">
        {(control) => (
          <Textarea {...control} rows={5} value={content} onChange={(event) => setContent(event.target.value)} placeholder="Notes, reading or setup steps" />
        )}
      </Field>
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium">
          <Checkbox checked={preview} onCheckedChange={(checked) => setPreview(Boolean(checked))} /> Free preview for everyone
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium">
          <Checkbox checked={published} onCheckedChange={(checked) => setPublished(Boolean(checked))} /> Show to learners
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!title.trim() || save.isPending} onClick={() => save.mutate()}>
          Save lesson
        </Button>
        <Button asChild variant="outline">
          <Link href={`/lessons/${lesson.id}`}>Preview</Link>
        </Button>
        <ConfirmActionDialog
          title="Delete this lesson?"
          description={`"${lesson.title}" and its files are removed from the course. You cannot undo this.`}
          confirmLabel="Delete"
          variant="destructive"
          onConfirm={() => remove.mutate()}
          trigger={
            <Button variant="ghost" disabled={remove.isPending}>
              Delete
            </Button>
          }
        />
      </div>

      {kind === "VIDEO" ? <VideoPanel lessonId={lesson.id} onChanged={refresh} /> : null}
      {kind === "QUIZ" || quizId ? <QuizEditor lessonId={lesson.id} quizId={quizId} onSaved={refresh} /> : null}
      {kind === "ASSIGNMENT" || assignmentId ? <AssignmentPanel lessonId={lesson.id} assignmentId={assignmentId} onSaved={refresh} /> : null}
      <LessonResources lessonId={lesson.id} resources={detail.resources ?? []} onChanged={refresh} />
    </div>
  );
}

function uploadWithTus(file: File, ticket: Awaited<ReturnType<typeof instructorApi.getUploadUrl>>, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    new tus.Upload(file, {
      endpoint: ticket.uploadUrl,
      headers: ticket.headers,
      metadata: ticket.metadata,
      retryDelays: [0, 1000, 3000, 5000],
      onError: reject,
      onProgress: (sent, total) => onProgress(Math.round((sent / total) * 100)),
      onSuccess: () => resolve(),
    }).start();
  });
}

function VideoPanel({ lessonId, onChanged }: { lessonId: number; onChanged: () => void }) {
  const [file, setFile] = React.useState<File | null>(null);
  const [progress, setProgress] = React.useState<number | null>(null);
  const [uploads, setUploads] = React.useState(0);
  // After an upload the video service needs a moment before it reports a state. Until then it is processing.
  const current = (stored?: VideoStatus | null) =>
    uploads > 0 && progress === null && stored !== "READY" && stored !== "FAILED" ? "PROCESSING" : stored;
  const lesson = useQuery({
    queryKey: queryKeys.lesson(lessonId),
    queryFn: () => learnerApi.getLesson(lessonId),
    refetchInterval: (query) => (isProcessing(current(query.state.data?.video?.status)) ? 4000 : false),
  });
  const status = current(lesson.data?.video?.status);

  const upload = useMutation<void, Error, File>({
    mutationFn: async (video) => {
      const ticket = await instructorApi.getUploadUrl(lessonId, {
        fileName: video.name,
        mimeType: video.type || "video/mp4",
        fileSizeBytes: video.size,
      });
      await uploadWithTus(video, ticket, setProgress);
    },
    onSuccess: () => {
      toast.success("Video uploaded. It is being prepared for playback.");
      setFile(null);
      setUploads((count) => count + 1);
      onChanged();
    },
    onError: (error) => toast.error(`The upload stopped: ${error.message}`),
    onSettled: () => setProgress(null),
  });

  // The outline shows whether each lesson is ready, so it reloads when the video state changes.
  const lastStatus = React.useRef(status);
  React.useEffect(() => {
    if (lastStatus.current !== status) onChanged();
    lastStatus.current = status;
  }, [status, onChanged]);

  return (
    <div className="grid grid-cols-1 gap-4 rounded-2xl border-[1.7px] border-dashed bg-muted/40 p-4 sm:p-5">
      <p className="flex items-center gap-3">
        <span className="font-extrabold">Video status</span>
        <Badge key={status} variant={status === "READY" ? "mint" : isProcessing(status) ? "default" : "destructive"} className="animate-stick">
          {status ? (videoLabels[status] ?? status) : "Missing"}
        </Badge>
      </p>
      <div className="grid grid-cols-1 gap-2">
        <Label htmlFor={`lesson-video-file-${lessonId}`}>Video file</Label>
        <div className="flex flex-wrap gap-3">
          <Input
            // A new input after each upload clears the chosen file name.
            key={uploads}
            id={`lesson-video-file-${lessonId}`}
            type="file"
            accept="video/*"
            className="w-auto max-w-full min-w-0 flex-1"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <Button variant="outline" disabled={!file || upload.isPending} onClick={() => file && upload.mutate(file)}>
            <UploadCloud aria-hidden="true" /> Upload Video
          </Button>
        </div>
      </div>
      {progress !== null ? (
        <div className="grid grid-cols-1 gap-2">
          <p className="text-sm font-medium">Sending the video: {progress}%. Keep this page open.</p>
          <Progress value={progress} aria-label="Upload progress" />
        </div>
      ) : null}
    </div>
  );
}

function AssignmentPanel({ lessonId, assignmentId, onSaved }: { lessonId: number; assignmentId?: number | null; onSaved: () => void }) {
  const [title, setTitle] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [maxScore, setMaxScore] = React.useState("100");
  const [dueDays, setDueDays] = React.useState("7");
  const create = useMutation({
    mutationFn: () =>
      instructorApi.createAssignment({
        lessonId,
        title: title.trim(),
        instructions: instructions.trim() || undefined,
        maxScore: Number(maxScore || 100),
        dueDays: Number(dueDays || 0),
      }),
    onSuccess: () => {
      toast.success("Assignment created");
      onSaved();
    },
    onError: (error) => toast.error((error as Error).message),
  });

  return (
    <div className="grid grid-cols-1 gap-4 rounded-2xl border-[1.7px] border-dashed bg-muted/40 p-4 sm:p-5">
      <h4 className="text-base font-extrabold">Assignment</h4>
      {assignmentId ? (
        <Button asChild variant="outline" className="w-fit">
          <Link href={`/assignments/${assignmentId}`}>Open assignment</Link>
        </Button>
      ) : (
        <>
          <Field label="Assignment title">
            {(control) => <Input {...control} value={title} onChange={(event) => setTitle(event.target.value)} />}
          </Field>
          <Field label="What learners must do">
            {(control) => <Textarea {...control} rows={4} value={instructions} onChange={(event) => setInstructions(event.target.value)} />}
          </Field>
          <div className="grid max-w-sm grid-cols-2 gap-4">
            <Field label="Highest score">
              {(control) => <Input {...control} type="number" min="1" value={maxScore} onChange={(event) => setMaxScore(event.target.value)} />}
            </Field>
            <Field label="Days to finish">
              {(control) => <Input {...control} type="number" min="0" value={dueDays} onChange={(event) => setDueDays(event.target.value)} />}
            </Field>
          </div>
          <Button className="w-fit" disabled={!title.trim() || create.isPending} onClick={() => create.mutate()}>
            Create assignment
          </Button>
        </>
      )}
    </div>
  );
}
