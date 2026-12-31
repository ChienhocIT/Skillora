"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { authApi, instructorApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { InstructorApplication } from "@/lib/types";

const messages: Record<Exclude<InstructorApplication["status"], "APPROVED">, string> = {
  PENDING: "An admin is reviewing your profile. You can prepare draft courses now and submit them once you are approved.",
  REJECTED: "Your profile was not approved. Update it below to send it back for review.",
  SUSPENDED: "Your courses are not on sale and new submissions are paused. Enrolled learners keep their access.",
};

const unverifiedMessage =
  "Verify your email first, then an admin can approve your profile. You can prepare draft courses in the meantime.";

export function InstructorStatusNotice() {
  const { data: user } = useQuery({ queryKey: queryKeys.me, queryFn: () => authApi.me(), retry: false });
  const needsReview = Boolean(user?.roles.includes("INSTRUCTOR") && !user.roles.includes("ADMIN"));
  const application = useQuery({
    queryKey: queryKeys.instructorApplication,
    queryFn: () => instructorApi.myApplication(),
    enabled: needsReview,
  });
  const data = application.data;

  if (!needsReview || !data?.status || data.status === "APPROVED") {
    return null;
  }

  return (
    <Card>
      <CardContent className="space-y-4 px-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">Instructor review</h2>
            <StatusBadge status={data.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {data.status === "PENDING" && !data.emailVerified ? unverifiedMessage : messages[data.status]}
          </p>
          {data.reviewReason ? <p className="text-sm">Reason: {data.reviewReason}</p> : null}
        </div>
        {data.status === "REJECTED" ? <ApplicationForm application={data} /> : null}
      </CardContent>
    </Card>
  );
}

function ApplicationForm({ application }: { application: InstructorApplication }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = React.useState(application.title ?? "");
  const [expertise, setExpertise] = React.useState(application.expertise ?? "");
  const submit = useMutation({
    mutationFn: () => instructorApi.updateApplication({ title: title.trim(), expertise: expertise.trim() }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.instructorApplication, updated);
      toast.success("Profile sent for review");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  return (
    <form
      className="grid max-w-xl gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="application-title">Instructor title</Label>
        <Input id="application-title" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="application-expertise">Expertise</Label>
        <Textarea
          id="application-expertise"
          value={expertise}
          maxLength={500}
          rows={3}
          onChange={(event) => setExpertise(event.target.value)}
        />
      </div>
      <Button type="submit" className="w-fit" disabled={!title.trim() || !expertise.trim() || submit.isPending}>
        {submit.isPending ? "Sending" : "Send for review"}
      </Button>
    </form>
  );
}
