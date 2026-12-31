"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState } from "@/components/data-state";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { courseApi, instructorApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { externalUrl } from "@/lib/safe-url";
import type { AssignmentSubmission } from "@/lib/types";

export function GradingPage() {
  const [courseId, setCourseId] = React.useState("");
  const [assignmentId, setAssignmentId] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [page, setPage] = React.useState(0);

  const courses = useQuery({
    queryKey: queryKeys.instructorCourses(),
    queryFn: () => instructorApi.myCourses({ page: 0, size: 100 }),
  });
  const sections = useQuery({
    queryKey: queryKeys.builderSections(Number(courseId)),
    queryFn: () => courseApi.getSections(Number(courseId)),
    enabled: Boolean(courseId),
  });
  const assignments = (sections.data ?? []).flatMap((section) => section.lessons ?? []).filter((lesson) => lesson.assignmentId);
  const submissions = useQuery({
    queryKey: ["assignment-submissions", assignmentId, status, page],
    queryFn: () => instructorApi.getSubmissions(Number(assignmentId), { status: status === "ALL" ? undefined : status, page, size: 20 }),
    enabled: Boolean(assignmentId),
  });
  const failed = courses.isError ? courses : sections.isError ? sections : submissions.isError ? submissions : null;

  return (
    <AppShell>
      <PageHeader title="Grading" description="Pick an assignment, read the work, then grade it or send it back with notes." />

      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-3">
          <Field label="Course">
            {(control) => (
              <Select
                value={courseId}
                disabled={courses.isLoading}
                onValueChange={(value) => {
                  setCourseId(value);
                  setAssignmentId("");
                  setPage(0);
                }}
              >
                <SelectTrigger {...control} className="w-full">
                  <SelectValue placeholder="Select course..." />
                </SelectTrigger>
                <SelectContent>
                  {courses.data?.content.map((course) => (
                    <SelectItem key={course.id} value={String(course.id)}>
                      {course.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Assignment">
            {(control) => (
              <Select
                value={assignmentId}
                disabled={!assignments.length}
                onValueChange={(value) => {
                  setAssignmentId(value);
                  setPage(0);
                }}
              >
                <SelectTrigger {...control} className="w-full">
                  <SelectValue placeholder={!courseId ? "Pick a course first" : sections.isSuccess && !assignments.length ? "None in this course" : "Select assignment..."} />
                </SelectTrigger>
                <SelectContent>
                  {assignments.map((lesson) => (
                    <SelectItem key={lesson.assignmentId} value={String(lesson.assignmentId)}>
                      Assignment: {lesson.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Status">
            {(control) => (
              <Select
                value={status}
                onValueChange={(value) => {
                  setStatus(value);
                  setPage(0);
                }}
              >
                <SelectTrigger {...control} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="SUBMITTED">Submitted</SelectItem>
                  <SelectItem value="GRADED">Graded</SelectItem>
                  <SelectItem value="RETURNED">Returned</SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
        </CardContent>
      </Card>

      {failed ? <ErrorState message={failed.error?.message} onRetry={() => failed.refetch()} /> : null}
      {!failed && !assignmentId ? (
        courseId && sections.isSuccess && !assignments.length ? (
          <EmptyState title="No assignments in this course" message="Add an assignment to a lesson in the course builder. Work from learners then shows up here." />
        ) : (
          <EmptyState who="pencil" mood="happy" title="Nothing on the desk yet" message={courseId ? "Pick an assignment to see the work." : "Pick one of your courses to begin."} />
        )
      ) : null}
      {submissions.isLoading ? <Skeleton className="h-60" /> : null}
      {submissions.isSuccess && !submissions.data.content.length ? (
        <EmptyState
          mood="sleeping"
          title="No work to read"
          message={status === "ALL" ? "Learners have not handed in this assignment yet." : "No submission has this status."}
        />
      ) : null}
      {submissions.data?.content.length ? (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Learner</TableHead>
                  <TableHead>Work</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[21rem]">Grade and notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissions.data.content.map((submission) => (
                  <SubmissionRow key={submission.id} submission={submission} />
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
      {submissions.data ? <Pager page={submissions.data} onPageChange={setPage} /> : null}
    </AppShell>
  );
}

function SubmissionRow({ submission }: { submission: AssignmentSubmission }) {
  const queryClient = useQueryClient();
  const [score, setScore] = React.useState(String(submission.score ?? ""));
  const [feedback, setFeedback] = React.useState(submission.feedback ?? "");
  const [decision, setDecision] = React.useState(submission.passed == null ? "" : submission.passed ? "pass" : "fail");
  const grade = useMutation({
    mutationFn: (body: Parameters<typeof instructorApi.gradeSubmission>[1]) => instructorApi.gradeSubmission(submission.id, body),
    onSuccess: (_, body) => {
      toast.success(body.status === "GRADED" ? "Submission graded" : "Submission returned for revision");
      queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
    },
    onError: (error) => toast.error((error as Error).message),
  });
  const learner = submission.studentName ?? `Learner ${submission.userId}`;
  const file = externalUrl(submission.fileUrl);

  return (
    <TableRow className="align-top">
      <TableCell data-label="Learner">
        <div>
          <p className="font-extrabold">{learner}</p>
          <p className="text-[13px] text-muted-foreground">{formatDate(submission.submittedAt)}</p>
          {submission.late ? <p className="text-[13px] font-extrabold text-destructive">Late</p> : null}
        </div>
      </TableCell>
      <TableCell data-label="Work" className="whitespace-normal">
        <div className="max-w-[46ch] min-w-0">
          {submission.content ? <p className="max-h-60 overflow-y-auto leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">{submission.content}</p> : null}
          {file ? (
            <Button asChild variant="link" className="px-0">
              <a href={file} target="_blank" rel="noopener noreferrer">
                Open the attached link
              </a>
            </Button>
          ) : submission.fileUrl ? (
            <p className="mt-1 text-[13px] text-muted-foreground [overflow-wrap:anywhere]">Link not opened, it is not a web address: {submission.fileUrl}</p>
          ) : null}
        </div>
      </TableCell>
      <TableCell data-label="Status">
        <StatusBadge status={submission.status} />
      </TableCell>
      <TableCell data-label="" className="max-md:text-left">
        <form
          className="grid w-full gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            grade.mutate({ status: "GRADED", score: Number(score), passed: decision === "pass", feedback });
          }}
        >
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <Select value={decision} onValueChange={setDecision}>
              <SelectTrigger aria-label={`Result for ${learner}`} className="w-full">
                <SelectValue placeholder="Pass or fail" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pass">Pass</SelectItem>
                <SelectItem value="fail">Fail</SelectItem>
              </SelectContent>
            </Select>
            <Input type="number" min="0" aria-label={`Score for ${learner}`} value={score} onChange={(event) => setScore(event.target.value)} placeholder="Score" />
          </div>
          <Textarea
            aria-label={`Notes for ${learner}`}
            rows={2}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            placeholder="What works, and what to do next"
          />
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" size="sm" disabled={!score || !decision || grade.isPending}>
              Grade
            </Button>
            {submission.status !== "RETURNED" && submission.passed !== true ? (
              <Button type="button" size="sm" variant="outline" disabled={!feedback.trim() || grade.isPending} onClick={() => grade.mutate({ status: "RETURNED", feedback })}>
                Return for revision
              </Button>
            ) : null}
          </div>
        </form>
      </TableCell>
    </TableRow>
  );
}
