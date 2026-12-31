"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, FileCheck2, FileText, HelpCircle, ListVideo } from "lucide-react";
import { toast } from "sonner";

import { Mascot, type MascotMood } from "@/components/art";
import { AskAiButton } from "@/components/ask-ai-button";
import { AppShell } from "@/components/app-shell";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { learnerApi } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { celebrate } from "@/lib/motion";
import { queryKeys } from "@/lib/query-keys";
import { externalUrl } from "@/lib/safe-url";
import type { Lesson, LessonVideo } from "@/lib/types";

export function LessonPage({ lessonId, enrollmentId }: { lessonId: number; enrollmentId?: number }) {
  const queryClient = useQueryClient();
  const lesson = useQuery({
    queryKey: queryKeys.lesson(lessonId),
    queryFn: () => learnerApi.getLesson(lessonId),
  });
  const progress = useQuery({
    queryKey: queryKeys.enrollmentProgress(enrollmentId ?? 0),
    queryFn: () => learnerApi.enrollmentProgress(enrollmentId!),
    enabled: Boolean(enrollmentId),
    retry: false,
  });
  const completed = progress.data?.some((item) => item.lessonId === lessonId && item.completed) ?? false;

  const markDone = useMutation({
    mutationFn: () =>
      learnerApi.markLessonProgress(enrollmentId!, lessonId, {
        watchedSeconds: lesson.data?.durationSeconds ?? 0,
        completed: true,
      }),
    onSuccess: () => {
      const last = progress.data?.every((item) => item.completed || item.lessonId === lessonId);
      celebrate(last ? 60 : 16);
      toast.success("Lesson marked as complete", last ? { description: "That was the last one. Course finished!" } : undefined);
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollmentProgress(enrollmentId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollmentsRoot });
      queryClient.invalidateQueries({ queryKey: queryKeys.learningDashboard });
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const data = lesson.data;

  return (
    <AppShell>
      {enrollmentId ? (
        <Button asChild variant="link" size="sm" className="w-fit px-0">
          <Link href={`/learn/${enrollmentId}`}>
            <ArrowLeft aria-hidden="true" /> All lessons
          </Link>
        </Button>
      ) : null}

      {lesson.isLoading ? <PageSkeleton rows={4} /> : null}
      {lesson.isError ? <ErrorState message={lesson.error.message} onRetry={() => lesson.refetch()} /> : null}

      {data ? (
        <>
          <PageHeader
            title={data.title}
            description={`${formatDuration(data.durationSeconds)}${data.preview ? ", free preview" : ""}`}
            actions={
              <>
                <AskAiButton
                  courseId={data.courseId}
                  label="Ask AI about this lesson"
                  prompt={`Help me understand the lesson "${data.title}". Give me a concise summary, key terms, and two practice questions.`}
                  size="default"
                />
                {enrollmentId && data.type !== "QUIZ" && data.type !== "ASSIGNMENT" ? (
                  completed ? (
                    <Button asChild>
                      <Link href={`/learn/${enrollmentId}`}>
                        Next lesson <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : (
                    <Button onClick={() => markDone.mutate()} disabled={markDone.isPending}>
                      <Check aria-hidden="true" strokeWidth={3} /> Mark Complete
                    </Button>
                  )
                ) : null}
              </>
            }
          />

          <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_290px]">
            <div className="grid min-w-0 gap-7">
              <LessonPlayer lesson={data} />
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Lesson notes</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="max-w-[72ch] text-base leading-8 whitespace-pre-wrap">
                  {data.content || <span className="text-muted-foreground">This lesson has no written notes.</span>}
                </CardContent>
              </Card>
            </div>

            <aside aria-label="Lesson extras" className="grid gap-6 md:max-xl:grid-cols-2">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>
                    <h2>Practice</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2.5">
                  {data.quizId ? (
                    <Button asChild>
                      <Link href={`/quizzes/${data.quizId}`}>
                        <HelpCircle aria-hidden="true" /> Take the quiz
                      </Link>
                    </Button>
                  ) : null}
                  {data.assignmentId ? (
                    <Button asChild variant="secondary">
                      <Link href={`/assignments/${data.assignmentId}`}>
                        <FileCheck2 aria-hidden="true" /> Open assignment
                      </Link>
                    </Button>
                  ) : null}
                  {!data.quizId && !data.assignmentId ? <p className="text-muted-foreground">Nothing to hand in for this lesson.</p> : null}
                </CardContent>
              </Card>

              <Card size="sm">
                <CardHeader>
                  <CardTitle>
                    <h2>Resources</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2.5">
                  {data.resources?.length ? (
                    data.resources.map((resource) => (
                      <Button key={resource.id} asChild variant="outline" className="w-full min-w-0 justify-start">
                        <a href={externalUrl(resource.fileUrl)} target="_blank" rel="noopener noreferrer" download>
                          <FileText aria-hidden="true" />
                          <span className="truncate">{resource.name}</span>
                        </a>
                      </Button>
                    ))
                  ) : (
                    <p className="text-muted-foreground">No files attached.</p>
                  )}
                </CardContent>
              </Card>
            </aside>
          </div>
        </>
      ) : null}
    </AppShell>
  );
}

function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const { video } = lesson;
  const playbackUrl = video?.playbackUrl ?? lesson.videoUrl;
  let player: React.ReactNode;

  if (video?.status === "READY" && video.embedUrl) {
    player = (
      <iframe
        src={video.embedUrl}
        title={lesson.title}
        className="size-full border-0"
        loading="lazy"
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen;"
        allowFullScreen
      />
    );
  } else if (playbackUrl && (!video?.status || video.status === "READY")) {
    player = <video src={playbackUrl} className="size-full object-contain" controls controlsList="nodownload" />;
  } else if (!video && (lesson.quizId || lesson.assignmentId || lesson.content)) {
    // A written, quiz or assignment lesson: no empty player.
    return null;
  }

  return player ? (
    <div className="sticker aspect-video overflow-hidden bg-coal">{player}</div>
  ) : (
    <VideoState video={video} />
  );
}

function VideoState({ video }: { video?: LessonVideo | null }) {
  const working = video?.status === "UPLOADING" || video?.status === "PROCESSING";
  const failed = video?.status === "FAILED";
  const mood: MascotMood = working ? "thinking" : failed ? "sad" : "sleeping";
  const title = working ? "Video is processing" : failed ? "Video processing failed" : "No video in this lesson";
  const message = working
    ? "It will play here as soon as it is ready."
    : failed
      ? (video?.errorMessage ?? "The instructor has to upload it again.")
      : "Read the notes below instead.";

  return (
    <div className="sticker sticker-lilac flex aspect-video flex-col items-center justify-center gap-1 p-4 text-center">
      <Mascot who="bulb" mood={mood} className="w-[26%] max-w-40" />
      <p className="mt-2 flex items-center gap-2 text-lg font-extrabold">
        <ListVideo aria-hidden="true" className="size-5" />
        <span>{title}</span>
      </p>
      <p className="max-w-md text-sm text-muted-foreground [overflow-wrap:anywhere]">{message}</p>
    </div>
  );
}
