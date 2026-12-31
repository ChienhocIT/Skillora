"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import { refundReasonLabel } from "@/components/refund-notice";
import { RoleGuard } from "@/components/role-guard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { adminApi } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { AdminRefund, RefundStatus } from "@/lib/types";

const tabs: Array<{ value: RefundStatus; label: string; empty: string }> = [
  { value: "REQUESTED", label: "To review", empty: "No refund request is waiting for a decision." },
  { value: "APPROVED", label: "To send back", empty: "No customer is waiting for money." },
  { value: "COMPLETED", label: "Sent back", empty: "No refund has been sent yet." },
  { value: "REJECTED", label: "Rejected", empty: "No request has been rejected." },
];

type Action =
  | { type: "approve"; refundId: number }
  | { type: "reject" | "complete"; refundId: number; text: string }
  | { type: "create"; orderItemId: number; text: string };

function runAction(action: Action) {
  switch (action.type) {
    case "approve": return adminApi.approveRefund(action.refundId);
    case "reject": return adminApi.rejectRefund(action.refundId, action.text);
    case "complete": return adminApi.completeRefund(action.refundId, action.text);
    case "create": return adminApi.createRefund(action.orderItemId, action.text);
  }
}

const successMessage: Record<Action["type"], string> = {
  approve: "Refund approved. Send the money, then record its reference.",
  reject: "Refund request rejected",
  complete: "Refund recorded as sent",
  create: "Refund created. Send the money, then record its reference.",
};

export function RefundsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState<RefundStatus>("REQUESTED");
  const [page, setPage] = React.useState(0);
  const refunds = useQuery({
    queryKey: queryKeys.adminRefunds(status, page),
    queryFn: () => adminApi.refunds(status, page),
  });
  const toReview = useQuery({
    queryKey: queryKeys.adminRefunds("REQUESTED", 0),
    queryFn: () => adminApi.refunds("REQUESTED", 0),
  });
  const toSend = useQuery({
    queryKey: queryKeys.adminRefunds("APPROVED", 0),
    queryFn: () => adminApi.refunds("APPROVED", 0),
  });
  const waiting: Partial<Record<RefundStatus, number>> = {
    REQUESTED: toReview.data?.totalElements,
    APPROVED: toSend.data?.totalElements,
  };

  const act = useMutation({
    mutationFn: runAction,
    onSuccess: (_, action) => {
      toast.success(successMessage[action.type]);
      setPage(0);
      queryClient.invalidateQueries({ queryKey: queryKeys.adminRefundsRoot });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminRevenue });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminDashboard });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogsRoot });
    },
    onError: (error) => toast.error((error as Error).message),
  });
  const list = refunds.data?.content ?? [];

  return (
    <RoleGuard roles={["ADMIN"]}>
      <AppShell>
        <PageHeader
          title="Refunds"
          description="Skillora does not move money by itself. Send each refund in the VNPay or MoMo merchant portal, then record its reference here."
          actions={<RefundCourseDialog
            pending={act.isPending}
            onCreate={(orderItemId, text) => act.mutate({ type: "create", orderItemId, text })}
          />}
        />
        <Tabs
          value={status}
          onValueChange={(value) => {
            setStatus(value as RefundStatus);
            setPage(0);
          }}
        >
          <TabsList>
            {tabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}{waiting[tab.value] ? ` (${waiting[tab.value]})` : ""}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {refunds.isLoading ? <PageSkeleton rows={4} /> : null}
        {refunds.isError ? (
          <ErrorState message={(refunds.error as Error).message} onRetry={() => refunds.refetch()} />
        ) : null}
        {refunds.isSuccess && list.length === 0 ? (
          <EmptyState title="Nothing here" message={tabs.find((tab) => tab.value === status)!.empty} />
        ) : null}
        {list.length > 0 ? (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Refund</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((item) => (
                  <RefundRow key={item.refund.id} item={item} pending={act.isPending} onAct={act.mutate} />
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : null}
        {refunds.data && refunds.data.totalPages > 1 ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Page {page + 1} of {refunds.data.totalPages}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={refunds.data.first} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={refunds.data.last} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </AppShell>
    </RoleGuard>
  );
}

function RefundRow({ item, pending, onAct }: {
  item: AdminRefund;
  pending: boolean;
  onAct: (action: Action) => void;
}) {
  const { refund } = item;
  const money = formatMoney(refund.amount, refund.currency);
  const overLimit = item.currentOpenedLessons != null && item.allowedLessons != null
    && item.currentOpenedLessons > item.allowedLessons;
  return (
    <TableRow>
      <TableCell>
        <p className="font-medium">{item.customerName}</p>
        <p className="text-xs text-muted-foreground">{item.customerEmail}</p>
      </TableCell>
      <TableCell className="max-w-[360px] whitespace-normal">
        <p>{refund.courseTitle ?? "Whole payment"}</p>
        <p className="text-xs text-muted-foreground">{refundReasonLabel[refund.reason]}</p>
        {item.totalLessons != null ? (
          <p className="text-xs text-muted-foreground">
            Opened {item.openedLessons} of {item.totalLessons} lessons when requested
          </p>
        ) : null}
        {overLimit ? (
          <p className="text-xs font-medium text-destructive">
            Kept learning after asking: {item.currentOpenedLessons} opened now, the limit is {item.allowedLessons}
          </p>
        ) : null}
        {refund.customerNote ? <p className="mt-1 text-xs">Customer: {refund.customerNote}</p> : null}
        {refund.adminNote ? <p className="mt-1 text-xs">Admin: {refund.adminNote}</p> : null}
      </TableCell>
      <TableCell>
        <p>Order #{refund.orderId}</p>
        <p className="text-xs text-muted-foreground">
          {item.gateway ?? "Unknown gateway"} {item.gatewayTransactionId ?? ""}
        </p>
        {refund.gatewayRefundReference ? (
          <p className="text-xs">Refund reference: {refund.gatewayRefundReference}</p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          {refund.completedAt ? `Sent ${formatDate(refund.completedAt)}` : `Opened ${formatDate(refund.createdAt)}`}
        </p>
      </TableCell>
      <TableCell className="text-right font-medium">{money}</TableCell>
      <TableCell>
        <div className="flex justify-end gap-2">
          {refund.status === "REQUESTED" ? (
            <>
              <ConfirmActionDialog
                title={`Approve a refund of ${money}?`}
                description={`${item.customerName} loses access to ${refund.courseTitle} immediately. You still have to send the money.`}
                confirmLabel="Approve refund"
                disabled={pending}
                onConfirm={() => onAct({ type: "approve", refundId: refund.id })}
                trigger={<Button size="sm" disabled={pending}><Check className="mr-2 h-4 w-4" />Approve</Button>}
              />
              <ReasonDialog
                title="Reject this refund request"
                description="The customer sees this reason and keeps the course."
                placeholder="e.g. Most of the course was already watched..."
                disabled={pending}
                onConfirm={(text) => onAct({ type: "reject", refundId: refund.id, text })}
              />
            </>
          ) : null}
          {refund.status === "APPROVED" ? (
            <ReasonDialog
              title={`Record the refund of ${money}`}
              description={`Send exactly ${money} for transaction ${item.gatewayTransactionId ?? "of this order"} first. This cannot be undone here.`}
              actionLabel="Record as sent"
              reasonLabel="Gateway refund reference"
              confirmLabel="Save reference"
              placeholder="The refund transaction number from the portal"
              variant="default"
              maxLength={150}
              disabled={pending}
              onConfirm={(text) => onAct({ type: "complete", refundId: refund.id, text })}
            />
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}

/** Starts a refund for a course that was removed or is faulty, which has no time or progress limit. */
function RefundCourseDialog({ pending, onCreate }: {
  pending: boolean;
  onCreate: (orderItemId: number, reason: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [orderNumber, setOrderNumber] = React.useState("");
  const lookup = useMutation({ mutationFn: (orderId: number) => adminApi.refundableOrder(orderId) });
  const order = lookup.data;
  const refunded = new Set(order?.refunds?.filter((item) => item.status !== "REJECTED").map((item) => item.orderItemId));
  const wasPaid = order?.status === "PAID" || order?.status === "PARTIALLY_REFUNDED";

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    setOrderNumber("");
    lookup.reset();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild><Button variant="outline">Refund a faulty course</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Refund a removed or faulty course</DialogTitle>
          <DialogDescription>
            The 7-day and progress limits do not apply. The customer loses access to the course at once.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            lookup.mutate(Number(orderNumber));
          }}
        >
          <Label htmlFor="refund-order">Order number</Label>
          <div className="flex gap-2">
            <Input
              id="refund-order"
              inputMode="numeric"
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
            />
            <Button type="submit" disabled={!/^[1-9]\d*$/.test(orderNumber) || lookup.isPending}>Find</Button>
          </div>
        </form>
        {lookup.isError ? <p className="text-sm text-destructive">{(lookup.error as Error).message}</p> : null}
        {order && !wasPaid ? (
          <p className="text-sm">Order #{order.id} is {order.status.toLowerCase()}, so it has no course to refund.</p>
        ) : null}
        {order && wasPaid ? (
          <ul className="divide-y">
            {order.items?.map((item) => {
              const title = item.courseTitleSnapshot ?? `Course #${item.courseId}`;
              return (
                <li key={item.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div>
                    <p className="font-medium">{title}</p>
                    <p className="text-muted-foreground">{formatMoney(item.finalPrice, order.currency)}</p>
                  </div>
                  {refunded.has(item.id) ? <span className="text-muted-foreground">Already in refunds</span> : (
                    <ReasonDialog
                      title={`Refund ${title}`}
                      description="The customer does not have to ask. This goes straight to the list of money to send back."
                      actionLabel="Refund"
                      reasonLabel="What is wrong with the course?"
                      confirmLabel="Create refund"
                      placeholder="e.g. Removed for copyright reasons..."
                      disabled={pending || Number(item.finalPrice ?? 0) <= 0}
                      onConfirm={(reason) => {
                        onCreate(item.id!, reason);
                        handleOpenChange(false);
                      }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
