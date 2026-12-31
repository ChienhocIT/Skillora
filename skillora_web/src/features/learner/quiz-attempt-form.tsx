"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { practiceApi } from "@/lib/api";
import type { Quiz, QuizAttempt, QuizAnswerInput } from "@/lib/types";
import { cn } from "@/lib/utils";

type Draft = Record<number, Omit<QuizAnswerInput, "questionId">>;

function readDraft(key: string): Draft {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? "{}");
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const draft: Draft = {};
      for (const [id, answer] of Object.entries(value)) {
        if (!answer || typeof answer !== "object") continue;
        draft[Number(id)] = {
          selectedOptionIds: Array.isArray(answer.selectedOptionIds) ? answer.selectedOptionIds.filter((n: unknown) => typeof n === "number") : [],
          textAnswer: typeof answer.textAnswer === "string" ? answer.textAnswer : "",
        };
      }
      return draft;
    }
  } catch { /* Storage can be unavailable or contain an obsolete draft. */ }
  return {};
}

function clearDraft(key: string) {
  try { sessionStorage.removeItem(key); } catch { /* In-memory answering still works without storage. */ }
}

export function QuizAttemptForm({ quiz, attempt, onFinish }: {
  quiz: Quiz; attempt: QuizAttempt; onFinish: (attempt: QuizAttempt) => void;
}) {
  const storageKey = `skillora:quiz-attempt:${attempt.id}`;
  const [draft, setDraft] = React.useState<Draft>(() => readDraft(storageKey));
  const questions = quiz.questions ?? [];
  const submitted = attempt.status === "SUBMITTED";
  const submit = useMutation({
    mutationFn: () => practiceApi.submitQuiz(quiz.id, attempt.id, questions.map((q) => q.type === "TEXT"
      ? { questionId: q.id, textAnswer: draft[q.id]?.textAnswer }
      : { questionId: q.id, selectedOptionIds: draft[q.id]?.selectedOptionIds ?? [] })),
    onSuccess: (result) => { clearDraft(storageKey); onFinish(result); toast.success("Quiz submitted"); },
    onError: (error) => toast.error((error as Error).message),
  });
  const change = (id: number, answer: Draft[number]) => {
    const next = { ...draft, [id]: answer };
    setDraft(next);
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep answering in memory. */ }
  };
  const complete = questions.length > 0 && questions.every((q) => q.type === "TEXT"
    ? Boolean(draft[q.id]?.textAnswer?.trim()) : Boolean(draft[q.id]?.selectedOptionIds?.length));

  const answered = questions.filter((q) => (q.type === "TEXT"
    ? draft[q.id]?.textAnswer?.trim() : draft[q.id]?.selectedOptionIds?.length)).length;

  return (
    <div className="grid gap-6">
      {!submitted ? (
        <div className="sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-stroke bg-card px-4 py-2.5 shadow-stamp-sm max-lg:top-20">
          <p className="text-sm font-extrabold">{answered} of {questions.length} answered</p>
          {attempt.deadlineAt ? (
            <QuizCountdown key={attempt.id} attempt={attempt} onExpire={() => {
              clearDraft(storageKey); onFinish({ ...attempt, status: "EXPIRED" });
            }} />
          ) : null}
        </div>
      ) : null}
      {questions.map((question, index) => {
        const result = attempt.answers?.find((answer) => answer.questionId === question.id);
        const text = question.content ?? question.text;
        return (
          <fieldset key={question.id} aria-labelledby={`quiz-question-${question.id}`} className="sticker min-w-0 p-5 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <p id={`quiz-question-${question.id}`} className="text-lg leading-snug font-extrabold sm:text-xl">{index + 1}. {text}</p>
              {result ? (
                <Badge variant={result.correct ? "mint" : "destructive"} className="shrink-0">
                  {result.correct ? "Correct" : "Incorrect"}, {result.pointsEarned ?? 0} pts
                </Badge>
              ) : null}
            </div>
            {question.type === "MULTIPLE" ? <p className="mt-1 text-[13px] text-muted-foreground">Choose every answer that fits.</p> : null}
            {question.type === "TEXT" ? (
              <div className="mt-4 grid gap-2">
                <Label htmlFor={`quiz-answer-${question.id}`}>Your answer for question {index + 1}</Label>
                <Textarea id={`quiz-answer-${question.id}`} maxLength={10000}
                  value={draft[question.id]?.textAnswer ?? ""} disabled={submitted || submit.isPending}
                  onChange={(event) => change(question.id, { textAnswer: event.target.value })} />
              </div>
            ) : (
              <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                {(question.answerOptions ?? question.options ?? []).map((option, optionIndex) => {
                  const checked = draft[question.id]?.selectedOptionIds?.includes(option.id) ?? false;
                  return (
                    <label key={option.id} className="quiz-option">
                      <Checkbox className="sr-only" checked={checked}
                        disabled={submitted || submit.isPending} onCheckedChange={(next) => {
                          const previous = draft[question.id]?.selectedOptionIds ?? [];
                          const ids = question.type === "MULTIPLE" && next ? [...previous, option.id] : [option.id];
                          change(question.id, { selectedOptionIds: next ? ids : previous.filter((id) => id !== option.id) });
                        }} />
                      <span aria-hidden="true" className="coin bg-card">{String.fromCharCode(65 + optionIndex)}</span>
                      <span className="min-w-0">{option.content ?? option.text}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
        );
      })}
      {!submitted ? (
        <div className="flex flex-wrap items-center gap-4">
          <Button size="lg" disabled={!complete || submit.isPending} onClick={() => submit.mutate()}>Submit Quiz</Button>
          {!complete ? <p className="text-sm text-muted-foreground">Answer all {questions.length} questions to submit.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

function QuizCountdown({ attempt, onExpire }: { attempt: QuizAttempt; onExpire: () => void }) {
  // Compare server timestamps, then monotonic elapsed time; the browser's wall clock is not authoritative.
  const [base] = React.useState(() => ({
    remaining: Math.max(0, Date.parse(attempt.deadlineAt!) - Date.parse(attempt.serverTime)),
    started: performance.now(),
  }));
  const [seconds, setSeconds] = React.useState(() => Math.ceil(base.remaining / 1000));
  React.useEffect(() => {
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((base.remaining - (performance.now() - base.started)) / 1000));
      setSeconds(left);
      if (left === 0) { clearInterval(timer); onExpire(); }
    }, 250);
    return () => clearInterval(timer);
  }, [base, onExpire]);
  return (
    <p role="timer" aria-label="Time remaining" className={cn(
      "flex items-center gap-2 rounded-full border-[1.7px] border-stroke px-3.5 py-1 text-sm font-extrabold text-coal tabular-nums",
      seconds <= 30 ? "bg-coral" : "bg-gold-soft",
    )}>
      <Clock aria-hidden="true" className="size-4" />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </p>
  );
}
