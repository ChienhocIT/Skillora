"use client";

import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Clock, HelpCircle, Target } from "lucide-react";
import { toast } from "sonner";

import { Mascot } from "@/components/art";
import { AppShell } from "@/components/app-shell";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { QuizAttemptForm } from "@/features/learner/quiz-attempt-form";
import { practiceApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { celebrate } from "@/lib/motion";
import { queryKeys } from "@/lib/query-keys";
import type { QuizAttempt } from "@/lib/types";

function AttemptBadge({ attempt }: { attempt: QuizAttempt }) {
  if (attempt.status === "IN_PROGRESS") return <Badge>In progress</Badge>;
  if (attempt.status === "EXPIRED") return <Badge variant="secondary">Expired</Badge>;
  return attempt.passed ? <Badge variant="mint">Passed</Badge> : <Badge variant="destructive">Failed</Badge>;
}

export function QuizPage({ quizId }: { quizId: number }) {
  const [selected, setSelected] = React.useState<QuizAttempt | null>(null);
  const quiz = useQuery({ queryKey: queryKeys.quiz(quizId), queryFn: () => practiceApi.getQuiz(quizId) });
  const attempts = useQuery({
    queryKey: queryKeys.quizAttempts(quizId), queryFn: () => practiceApi.getAttempts(quizId), retry: false,
  });
  const start = useMutation({
    mutationFn: () => practiceApi.startQuiz(quizId),
    onSuccess: async (attempt) => {
      setSelected(attempt);
      await Promise.all([quiz.refetch(), attempts.refetch()]);
    },
    onError: (error) => toast.error((error as Error).message),
  });
  const finish = (attempt: QuizAttempt) => {
    setSelected(attempt);
    attempts.refetch();
    if (attempt.status === "EXPIRED") quiz.refetch();
    if (attempt.passed) celebrate();
    window.scrollTo({ top: 0 });
  };

  const data = quiz.data;
  const attemptList = attempts.data ?? [];
  const current = selected ?? attemptList.find((attempt) => attempt.status === "IN_PROGRESS");
  const inProgress = current?.status === "IN_PROGRESS";
  const maxReached = data?.maxAttempts != null && attemptList.length >= data.maxAttempts;
  const questionCount = data?.questionCount ?? data?.questions?.length ?? 0;

  return (
    <AppShell>
      {quiz.isLoading ? <PageSkeleton rows={5} /> : null}
      {quiz.isError ? <ErrorState message={quiz.error.message} onRetry={() => quiz.refetch()} /> : null}
      {data ? (
        <>
          <PageHeader title={data.title} description={data.description ?? "Answer every question, then submit."} />
          <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_290px]">
            <section aria-label="Quiz" className="grid gap-6">
              {current?.status === "EXPIRED" ? (
                <Alert variant="destructive">
                  <Clock aria-hidden="true" />
                  <AlertTitle>Time is up. This attempt counts toward your limit.</AlertTitle>
                </Alert>
              ) : null}

              {!inProgress ? (
                <div className="sticker sticker-lilac flex flex-wrap items-center gap-x-7 gap-y-5 p-6">
                  <Mascot
                    who="owl"
                    mood={current?.status === "SUBMITTED" ? (current.passed ? "celebrating" : "sad") : "thinking"}
                    className="w-32 max-sm:mx-auto"
                  />
                  <div className="min-w-0 flex-1 basis-60">
                    {current?.status === "SUBMITTED" ? (
                      <div className="mb-4">
                        <h2 className="text-2xl font-extrabold">{current.passed ? "Quiz Completed!" : "Quiz Failed"}</h2>
                        <p className="mt-1 text-[15px]">
                          You scored <b className="font-extrabold">{current.score} out of 100</b>.
                        </p>
                      </div>
                    ) : null}
                    <ul className="grid gap-2 text-[15px] font-medium">
                      <li className="flex items-center gap-2.5">
                        <HelpCircle aria-hidden="true" className="size-[18px]" /> {questionCount} {questionCount === 1 ? "question" : "questions"}
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Target aria-hidden="true" className="size-[18px]" /> Score {data.passScore ?? data.passingScore ?? 70}% or more to pass
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Clock aria-hidden="true" className="size-[18px]" />
                        {data.timeLimitMins ? `${data.timeLimitMins} minutes per attempt` : "No time limit"}
                      </li>
                    </ul>
                    <Button
                      size="lg"
                      className="mt-5"
                      onClick={() => start.mutate()}
                      disabled={start.isPending || attempts.isLoading || attempts.isError || maxReached || questionCount === 0}
                    >
                      {attemptList.length > 0 ? "Retake Quiz" : "Start Quiz"}
                    </Button>
                    {maxReached ? <p className="mt-3 text-sm font-medium">You have used all {data.maxAttempts} attempts.</p> : null}
                    {!attemptList.length && data.timeLimitMins ? (
                      <p className="mt-3 text-[13px] text-muted-foreground">
                        The timer starts when you press Start Quiz. It keeps running if you reload the page.
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {current && current.status !== "EXPIRED" && ((data.questions?.length ?? 0) > 0 || current.status === "SUBMITTED") ? (
                <QuizAttemptForm key={current.id} quiz={data} attempt={current} onFinish={finish} />
              ) : null}
            </section>

            <Card size="sm">
              <CardHeader>
                <CardTitle>
                  <h2>Your attempts</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {attempts.isLoading ? <Skeleton className="h-12" /> : null}
                {attempts.isError ? (
                  <div className="grid justify-items-start gap-3">
                    <p>{attempts.error.message}</p>
                    <Button size="sm" variant="outline" onClick={() => attempts.refetch()}>
                      Retry
                    </Button>
                  </div>
                ) : null}
                {attempts.isSuccess && !attemptList.length ? <p className="text-muted-foreground">You have not tried this quiz yet.</p> : null}
                <ul>
                  {attemptList.map((attempt) => (
                    <li key={attempt.id} className="dashed-rule grid gap-1 py-3 first:border-t-0 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2 font-extrabold">
                        <span>Attempt {attempt.attemptNo ?? attempt.id}</span>
                        <AttemptBadge attempt={attempt} />
                      </div>
                      {attempt.status === "SUBMITTED" ? (
                        <p className="text-[13px] text-muted-foreground">
                          Score {attempt.score ?? 0}%, {formatDate(attempt.submittedAt)}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </AppShell>
  );
}
