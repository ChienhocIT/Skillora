"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ErrorState } from "@/components/data-state";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { instructorApi, practiceApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { Question, Quiz } from "@/lib/types";

type QuestionType = "SINGLE" | "MULTIPLE" | "TRUE_FALSE" | "TEXT";
type OptionDraft = { key: string; content: string; correct: boolean };
type QuestionDraft = {
  key: string;
  content: string;
  type: QuestionType;
  points: string;
  explanation: string;
  answerOptions: OptionDraft[];
};

let nextKey = 0;
const newKey = () => `draft-${nextKey++}`;
const blankOption = (correct = false): OptionDraft => ({ key: newKey(), content: "", correct });
const blankQuestion = (): QuestionDraft => ({
  key: newKey(),
  content: "",
  type: "SINGLE",
  points: "1",
  explanation: "",
  answerOptions: [blankOption(true), blankOption()],
});

function questionFromResponse(question: Question): QuestionDraft {
  return {
    key: newKey(),
    content: question.content ?? question.text ?? "",
    type: (question.type as QuestionType) ?? "SINGLE",
    points: String(question.points ?? 1),
    explanation: question.explanation ?? "",
    answerOptions: (question.answerOptions ?? question.options ?? []).map((option) => ({
      key: newKey(),
      content: option.content ?? option.text ?? "",
      correct: Boolean(option.correct),
    })),
  };
}

function moveUp<T>(list: T[], index: number) {
  const next = [...list];
  [next[index - 1], next[index]] = [next[index], next[index - 1]];
  return next;
}

export function QuizEditor({ lessonId, quizId, onSaved }: { lessonId: number; quizId?: number | null; onSaved: () => void }) {
  const quiz = useQuery({
    queryKey: queryKeys.quiz(quizId ?? 0),
    queryFn: () => practiceApi.getQuiz(quizId!),
    enabled: Boolean(quizId),
  });

  if (quizId && quiz.isLoading) return <Skeleton className="h-40" />;
  if (quizId && quiz.isError) return <ErrorState message={quiz.error.message} onRetry={() => quiz.refetch()} />;

  return (
    <QuizForm
      key={quizId ?? "new"}
      lessonId={lessonId}
      quiz={quizId ? quiz.data : undefined}
      onSaved={() => {
        if (quizId) quiz.refetch();
        onSaved();
      }}
    />
  );
}

function QuizForm({
  lessonId,
  quiz,
  onSaved,
}: {
  lessonId: number;
  quiz?: Quiz & { shuffleQuestions?: boolean };
  onSaved: () => void;
}) {
  const [title, setTitle] = React.useState(quiz?.title ?? "");
  const [description, setDescription] = React.useState(quiz?.description ?? "");
  const [passScore, setPassScore] = React.useState(String(quiz?.passScore ?? quiz?.passingScore ?? 80));
  const [timeLimit, setTimeLimit] = React.useState(quiz?.timeLimitMins ? String(quiz.timeLimitMins) : "");
  const [maxAttempts, setMaxAttempts] = React.useState(quiz?.maxAttempts ? String(quiz.maxAttempts) : "");
  const [shuffle, setShuffle] = React.useState(Boolean(quiz?.shuffleQuestions));
  const [questions, setQuestions] = React.useState(() =>
    quiz?.questions?.length ? quiz.questions.map(questionFromResponse) : [blankQuestion()],
  );
  const change = (key: string, update: (question: QuestionDraft) => QuestionDraft) =>
    setQuestions((current) => current.map((question) => (question.key === key ? update(question) : question)));

  const save = useMutation<unknown, Error>({
    mutationFn: () => {
      const body = {
        lessonId,
        title: title.trim(),
        description: description.trim() || undefined,
        passScore: Number(passScore || 0),
        timeLimitMins: timeLimit ? Number(timeLimit) : undefined,
        maxAttempts: maxAttempts ? Number(maxAttempts) : undefined,
        shuffleQuestions: shuffle,
        questions: questions.map((question, orderIndex) => ({
          content: question.content.trim(),
          type: question.type,
          points: Number(question.points || 1),
          orderIndex,
          explanation: question.explanation.trim() || undefined,
          answerOptions:
            question.type === "TEXT"
              ? []
              : question.answerOptions.map((option, index) => ({
                  content: option.content.trim(),
                  correct: option.correct,
                  orderIndex: index,
                })),
        })),
      };
      return quiz ? instructorApi.updateQuiz(quiz.id, body) : instructorApi.createQuiz(body);
    },
    onSuccess: () => {
      toast.success(quiz ? "Quiz updated" : "Quiz created");
      onSaved();
    },
    onError: (error) => toast.error(error.message),
  });

  const problem = !title.trim()
    ? "Give the quiz a title."
    : questions.some((question) => !question.content.trim())
      ? "Write every question."
      : questions.some((question) => question.type !== "TEXT" && question.answerOptions.some((option) => !option.content.trim()))
        ? "Fill in every answer option."
        : questions.some((question) => question.type !== "TEXT" && !question.answerOptions.some((option) => option.correct))
          ? "Mark a correct answer in every question."
          : null;

  return (
    <div className="grid grid-cols-1 gap-5 rounded-2xl border-[1.7px] border-dashed bg-muted/40 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-base font-extrabold">Quiz</h4>
        {quiz ? (
          <Button asChild size="sm" variant="link" className="px-0">
            <Link href={`/quizzes/${quiz.id}`}>See it as a learner</Link>
          </Button>
        ) : null}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Quiz title">{(control) => <Input {...control} value={title} onChange={(event) => setTitle(event.target.value)} />}</Field>
        <Field label="Quiz description">
          {(control) => <Input {...control} value={description} onChange={(event) => setDescription(event.target.value)} />}
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Field label="Pass score (%)">
          {(control) => <Input {...control} type="number" min="0" max="100" value={passScore} onChange={(event) => setPassScore(event.target.value)} />}
        </Field>
        <Field label="Time limit (min)">
          {(control) => <Input {...control} type="number" min="1" value={timeLimit} onChange={(event) => setTimeLimit(event.target.value)} placeholder="None" />}
        </Field>
        <Field label="Attempts">
          {(control) => <Input {...control} type="number" min="1" value={maxAttempts} onChange={(event) => setMaxAttempts(event.target.value)} placeholder="No limit" />}
        </Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-end text-sm font-medium">
          <Checkbox checked={shuffle} onCheckedChange={(checked) => setShuffle(Boolean(checked))} /> Shuffle questions
        </label>
      </div>

      <ol className="grid grid-cols-1 gap-4">
        {questions.map((question, index) => {
          const patch = (fields: Partial<QuestionDraft>) => change(question.key, (current) => ({ ...current, ...fields }));
          const patchOption = (key: string, fields: Partial<OptionDraft>) =>
            change(question.key, (current) => ({
              ...current,
              answerOptions: current.answerOptions.map((option) =>
                option.key === key
                  ? { ...option, ...fields }
                  : // Only a multiple-choice question has more than one correct answer.
                    { ...option, correct: fields.correct && current.type !== "MULTIPLE" ? false : option.correct },
              ),
            }));
          return (
            <li key={question.key} className="grid grid-cols-1 gap-4 rounded-2xl border-2 border-stroke bg-card p-4">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="coin bg-gold text-coal">{index + 1}</span>
                <span className="mr-auto font-extrabold">Question {index + 1}</span>
                <Button size="icon-sm" variant="ghost" aria-label={`Move question ${index + 1} up`} disabled={index === 0} onClick={() => setQuestions((current) => moveUp(current, index))}>
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Remove question ${index + 1}`}
                  disabled={questions.length === 1}
                  onClick={() => setQuestions((current) => current.filter((item) => item.key !== question.key))}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              <Input aria-label={`Text of question ${index + 1}`} value={question.content} onChange={(event) => patch({ content: event.target.value })} placeholder="What do you want to ask?" />
              <div className="grid grid-cols-[1fr_6rem] gap-4">
                <Field label="Answer type">
                  {(control) => (
                    <Select
                      value={question.type}
                      onValueChange={(type) =>
                        change(question.key, (current) => {
                          const firstCorrect = current.answerOptions.findIndex((option) => option.correct);
                          return {
                            ...current,
                            type: type as QuestionType,
                            answerOptions:
                              type === "MULTIPLE"
                                ? current.answerOptions
                                : current.answerOptions.map((option, at) => ({ ...option, correct: at === firstCorrect })),
                          };
                        })
                      }
                    >
                      <SelectTrigger {...control} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SINGLE">One correct answer</SelectItem>
                        <SelectItem value="MULTIPLE">Several correct answers</SelectItem>
                        <SelectItem value="TRUE_FALSE">True or false</SelectItem>
                        <SelectItem value="TEXT">Written answer</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </Field>
                <Field label="Points">
                  {(control) => <Input {...control} type="number" min="1" value={question.points} onChange={(event) => patch({ points: event.target.value })} />}
                </Field>
              </div>
              {question.type !== "TEXT" ? (
                <div className="grid grid-cols-1 gap-2.5">
                  <p className="text-[13px] text-muted-foreground">Tick the correct {question.type === "MULTIPLE" ? "answers" : "answer"}.</p>
                  {question.answerOptions.map((option, optionIndex) => (
                    <div key={option.key} className="flex items-center gap-2">
                      <Checkbox
                        checked={option.correct}
                        aria-label={`Option ${optionIndex + 1} is correct`}
                        onCheckedChange={(checked) => patchOption(option.key, { correct: Boolean(checked) })}
                      />
                      <Input
                        aria-label={`Option ${optionIndex + 1}`}
                        value={option.content}
                        onChange={(event) => patchOption(option.key, { content: event.target.value })}
                        placeholder={`Option ${optionIndex + 1}`}
                        className="min-w-0"
                      />
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Move option ${optionIndex + 1} up`}
                        disabled={optionIndex === 0}
                        onClick={() => patch({ answerOptions: moveUp(question.answerOptions, optionIndex) })}
                      >
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Remove option ${optionIndex + 1}`}
                        disabled={question.answerOptions.length <= 2}
                        onClick={() => patch({ answerOptions: question.answerOptions.filter((item) => item.key !== option.key) })}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                  <Button size="sm" variant="outline" className="w-fit" onClick={() => patch({ answerOptions: [...question.answerOptions, blankOption()] })}>
                    <Plus aria-hidden="true" /> Add option
                  </Button>
                </div>
              ) : null}
              <Field label="Explanation">
                {(control) => (
                  <Input {...control} value={question.explanation} onChange={(event) => patch({ explanation: event.target.value })} placeholder="Shown after grading" />
                )}
              </Field>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => setQuestions((current) => [...current, blankQuestion()])}>
          <Plus aria-hidden="true" /> Add question
        </Button>
        <Button disabled={Boolean(problem) || save.isPending} onClick={() => save.mutate()}>
          {quiz ? "Save quiz" : "Create quiz"}
        </Button>
        {problem ? <p className="text-[13px] text-muted-foreground">{problem}</p> : null}
      </div>
    </div>
  );
}
