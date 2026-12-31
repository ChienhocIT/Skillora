"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Mascot } from "@/components/art";
import { Field } from "@/components/field";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    <section className="note grid gap-x-5 gap-y-4 p-5 sm:grid-cols-[1fr_auto]">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-extrabold">Instructor review</h2>
          <StatusBadge status={data.status} />
        </div>
        <p className="mt-1.5 max-w-[65ch] text-[15px] leading-6">
          {data.status === "PENDING" && !data.emailVerified ? unverifiedMessage : messages[data.status]}
        </p>
        {data.reviewReason ? <p className="mt-2 text-[15px] font-extrabold">Reason: {data.reviewReason}</p> : null}
      </div>
      <Mascot who="owl" mood={data.status === "PENDING" ? "thinking" : "sad"} className="w-24 max-sm:hidden" />
      {data.status === "REJECTED" ? <ApplicationForm application={data} /> : null}
    </section>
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
      <Field label="Instructor title">
        {(control) => <Input {...control} value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />}
      </Field>
      <Field label="Expertise">
        {(control) => <Textarea {...control} value={expertise} maxLength={500} rows={3} onChange={(event) => setExpertise(event.target.value)} />}
      </Field>
      <Button type="submit" className="w-fit" disabled={!title.trim() || !expertise.trim() || submit.isPending}>
        Send for review
      </Button>
    </form>
  );
}
