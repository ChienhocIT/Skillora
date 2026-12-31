"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import { RoleGuard } from "@/components/role-guard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { adminApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { InstructorApplication, InstructorReviewStatus } from "@/lib/types";

const tabs: Array<{ value: InstructorReviewStatus; label: string }> = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "SUSPENDED", label: "Suspended" },
];

type Decision = { userId: number } & ({ action: "approve" } | { action: "reject" | "suspend"; reason: string });

export function InstructorReviewPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState<InstructorReviewStatus>("PENDING");
  const applications = useQuery({
    queryKey: queryKeys.adminInstructors(status),
    queryFn: () => adminApi.instructors(status),
  });
  const decide = useMutation({
    mutationFn: (decision: Decision) => {
      if (decision.action === "approve") return adminApi.approveInstructor(decision.userId);
      return decision.action === "reject"
        ? adminApi.rejectInstructor(decision.userId, decision.reason)
        : adminApi.suspendInstructor(decision.userId, decision.reason);
    },
    onSuccess: (updated) => {
      toast.success(`${updated.fullName} is now ${updated.status.toLowerCase()}`);
      queryClient.invalidateQueries({ queryKey: queryKeys.adminInstructorsRoot });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogsRoot });
    },
    onError: (error) => toast.error((error as Error).message),
  });
  const list = applications.data?.content ?? [];

  return (
    <RoleGuard roles={["ADMIN"]}>
      <AppShell>
        <PageHeader
          title="Instructors"
          description="Approve who can publish and sell courses. Suspending stops new sales and keeps enrolled learners' access."
        />
        <Tabs value={status} onValueChange={(value) => setStatus(value as InstructorReviewStatus)}>
          <TabsList>
            {tabs.map((tab) => <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>

        {applications.isLoading ? <PageSkeleton rows={4} /> : null}
        {applications.isError ? (
          <ErrorState message={(applications.error as Error).message} onRetry={() => applications.refetch()} />
        ) : null}
        {applications.isSuccess && list.length === 0 ? (
          <EmptyState title="No instructors here" message="No instructor has this review status." />
        ) : null}
        {list.length > 0 ? (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Profile</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((item) => (
                  <InstructorRow key={item.userId} item={item} pending={decide.isPending} onDecide={decide.mutate} />
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : null}
      </AppShell>
    </RoleGuard>
  );
}

function InstructorRow({ item, pending, onDecide }: {
  item: InstructorApplication;
  pending: boolean;
  onDecide: (decision: Decision) => void;
}) {
  return (
    <TableRow>
      <TableCell>
        <p className="font-medium">{item.fullName}</p>
        <p className="text-xs text-muted-foreground">{item.email}</p>
        {!item.emailVerified ? <p className="text-xs text-destructive">Email not verified</p> : null}
      </TableCell>
      <TableCell className="max-w-[420px] whitespace-normal">
        <p>{item.title ?? "No title"}</p>
        <p className="text-xs text-muted-foreground">{item.expertise ?? "No expertise provided"}</p>
        {item.reviewReason ? <p className="mt-1 text-xs">Reason: {item.reviewReason}</p> : null}
      </TableCell>
      <TableCell>{formatDate(item.submittedAt)}</TableCell>
      <TableCell>
        <div className="flex justify-end gap-2">
          {item.status !== "APPROVED" ? (
            <Button
              size="sm"
              disabled={pending || !item.emailVerified}
              onClick={() => onDecide({ userId: item.userId, action: "approve" })}
            >
              <Check className="mr-2 h-4 w-4" />
              Approve
            </Button>
          ) : null}
          {item.status === "PENDING" ? (
            <ReasonDialog
              title={`Reject ${item.fullName}`}
              description="The instructor sees this reason and can send an updated profile."
              placeholder="e.g. Please describe your teaching experience..."
              disabled={pending}
              onConfirm={(reason) => onDecide({ userId: item.userId, action: "reject", reason })}
            />
          ) : null}
          {item.status === "APPROVED" ? (
            <ReasonDialog
              title={`Suspend ${item.fullName}`}
              description="Their courses leave the catalog and cannot be bought. Enrolled learners keep their access."
              actionLabel="Suspend"
              reasonLabel="Reason for suspension"
              confirmLabel="Confirm Suspension"
              placeholder="e.g. Reported copyright violation..."
              disabled={pending}
              onConfirm={(reason) => onDecide({ userId: item.userId, action: "suspend", reason })}
            />
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}
