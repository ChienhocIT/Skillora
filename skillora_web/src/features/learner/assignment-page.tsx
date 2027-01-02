"use client";

import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, ExternalLink, Send } from "lucide-react";
import { toast } from "sonner";

import { Mascot } from "@/components/art";
import { AppShell } from "@/components/app-shell";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { practiceApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { externalUrl } from "@/lib/safe-url";

export function AssignmentPage({ assignmentId }: { assignmentId: number }) {
  const [content, setContent] = React.useState("");
  const [fileUrl, setFileUrl] = React.useState("");

  const assignment = useQuery({
    queryKey: queryKeys.assignment(assignmentId),
    queryFn: () => practiceApi.getAssignment(assignmentId),
  });

  const submit = useMutation({
    mutationFn: () => practiceApi.submitAssignment(assignmentId, { content, fileUrl }),
    onSuccess: () => {
      toast.success("Assignment submitted successfully");
      assignment.refetch();
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const assignmentData = assignment.data;
  const mySubmission = assignmentData?.mySubmission;

  const prevSubmissionId = React.useRef<number | undefined>(undefined);

  React.useEffect(() => {
    if (!mySubmission || mySubmission.id === prevSubmissionId.current) {
      return;
    }
    prevSubmissionId.current = mySubmission.id;
    setContent((current) => current || mySubmission.content || "");
    setFileUrl((current) => current || mySubmission.fileUrl || "");
  }, [mySubmission]);

  const isSubmitted = Boolean(mySubmission && mySubmission.status !== "RETURNED");
  const isGraded = mySubmission?.status === "GRADED";
  const maxScore = assignmentData?.maxScore ?? 100;
  const isOverdue = Boolean(assignmentData?.dueAt && !isSubmitted && new Date() > new Date(assignmentData.dueAt));
  const submittedUrl = externalUrl(mySubmission?.fileUrl);

  return (
    <AppShell>
      {assignment.isLoading ? <PageSkeleton rows={4} /> : null}
      {assignment.isError ? <ErrorState message={assignment.error.message} onRetry={() => assignment.refetch()} /> : null}

      {assignmentData ? (
        <>
          <PageHeader
            title={assignmentData.title}
            description={assignmentData.lessonTitle ? `Practice for "${assignmentData.lessonTitle}"` : "Read the brief, then hand in your work."}
          />
          {isOverdue ? (
            <Alert variant="destructive">
              <Clock aria-hidden="true" />
              <AlertTitle>The due date has passed</AlertTitle>
              <AlertDescription>You can still submit. Your work will be marked late.</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_290px]">
            <div className="grid gap-7">
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Instructions</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="max-w-[72ch] text-base leading-8 whitespace-pre-wrap">
                  {assignmentData.instructions ?? assignmentData.description ?? "The instructor has not written instructions yet."}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Your work</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-5">
                  <Field label="Submission notes / description">
                    {(control) => (
                      <Textarea
                        {...control}
                        rows={6}
                        value={content}
                        onChange={(event) => setContent(event.target.value)}
                        placeholder="What did you build, and how did you approach it?"
                        disabled={isSubmitted || submit.isPending}
                        className="min-h-40"
                      />
                    )}
                  </Field>
                  <Field label="File URL (e.g. Google Drive, GitHub repo)">
                    {(control) => (
                      <Input
                        {...control}
                        type="url"
                        value={fileUrl}
                        onChange={(event) => setFileUrl(event.target.value)}
                        placeholder="https://example.com/your-file"
                        disabled={isSubmitted || submit.isPending}
                      />
                    )}
                  </Field>

                  {!isSubmitted ? (
                    <Button
                      size="lg"
                      className="w-fit max-sm:w-full"
                      disabled={submit.isPending || (!content.trim() && !fileUrl.trim())}
                      onClick={() => submit.mutate()}
                    >
                      <Send aria-hidden="true" /> Submit Assignment
                    </Button>
                  ) : (
                    <Alert>
                      <CheckCircle2 aria-hidden="true" />
                      <AlertTitle>Submission Recorded</AlertTitle>
                      <AlertDescription>
                        <p>Handed in {formatDate(mySubmission?.submittedAt)}.</p>
                        {submittedUrl ? (
                          <Button asChild variant="outline" size="sm" className="mt-3 bg-white text-coal hover:bg-white">
                            <a href={submittedUrl} target="_blank" rel="noopener noreferrer">
                              <ExternalLink aria-hidden="true" /> Open submitted link
                            </a>
                          </Button>
                        ) : null}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            </div>

            <aside aria-label="Assignment status" className="grid gap-6 lg:max-xl:order-first">
              <div className="sticker sticker-lilac p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-extrabold">Status</h2>
                  <StatusBadge status={mySubmission?.status ?? "UNSUBMITTED"} />
                </div>
                {isGraded ? (
                  <div className="mt-3 flex items-center gap-4">
                    <Mascot who="owl" mood={mySubmission.passed === false ? "sad" : "celebrating"} className="w-20" />
                    <div>
                      <p className="text-3xl font-extrabold tracking-[-0.05em] tabular-nums">
                        {mySubmission.score}
                        <span className="text-lg"> / {maxScore}</span>
                      </p>
                      <p className="text-sm font-extrabold">
                        {mySubmission.passed == null ? "Waiting for a pass or fail decision" : mySubmission.passed ? "Passed" : "Not passed"}
                      </p>
                    </div>
                  </div>
                ) : null}
                <dl className="dashed-rule mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 pt-4 text-sm">
                  <dt>Due</dt>
                  <dd className="text-right font-extrabold">{formatDate(assignmentData.dueAt)}</dd>
                  <dt>Max score</dt>
                  <dd className="text-right font-extrabold">{maxScore} points</dd>
                </dl>
                {mySubmission?.late ? <p className="mt-3 text-sm font-extrabold text-berry">This submission was handed in late.</p> : null}
              </div>

              {mySubmission?.feedback ? (
                <div className="note rotate-[0.8deg]">
                  <h2 className="font-extrabold">Feedback from your instructor</h2>
                  <p className="mt-1.5 leading-6 whitespace-pre-wrap">{mySubmission.feedback}</p>
                </div>
              ) : null}
            </aside>
          </div>
        </>
      ) : null}
    </AppShell>
  );
}
