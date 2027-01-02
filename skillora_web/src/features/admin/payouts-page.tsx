"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { ReasonDialog } from "@/components/reason-dialog";
import { RevenueTable } from "@/components/revenue-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { adminApi } from "@/lib/api";
import { formatBalance, formatDate, formatMonth } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { AdminPayout, PayoutReport, PayoutStatus } from "@/lib/types";

const tabs: Array<{ value: PayoutStatus; label: string; empty: string }> = [
  { value: "PENDING", label: "To review", empty: "No closed month is waiting for a decision." },
  { value: "APPROVED", label: "To send", empty: "No instructor is waiting for money." },
  { value: "PAID", label: "Paid", empty: "No payout has been sent yet." },
];

type Action =
  | { type: "approve"; payoutId: number }
  | { type: "return" | "complete"; payoutId: number; text: string };

function runAction(action: Action) {
  switch (action.type) {
    case "approve": return adminApi.approvePayout(action.payoutId);
    case "return": return adminApi.returnPayout(action.payoutId, action.text);
    case "complete": return adminApi.completePayout(action.payoutId, action.text);
  }
}

const successMessage: Record<Action["type"], string> = {
  approve: "Payout approved. Send the money, then record its reference.",
  return: "Payout is back in review",
  complete: "Payout recorded as paid",
};

export function PayoutsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState<PayoutStatus>("PENDING");
  const [page, setPage] = React.useState(0);
  const payouts = useQuery({
    queryKey: queryKeys.adminPayouts(status, page),
    queryFn: () => adminApi.payouts(status, page),
  });
  const report = useQuery({ queryKey: queryKeys.adminPayoutReport, queryFn: adminApi.payoutReport });
  const act = useMutation({
    mutationFn: runAction,
    onSuccess: (_, action) => {
      toast.success(successMessage[action.type]);
      setPage(0);
      queryClient.invalidateQueries({ queryKey: queryKeys.adminPayoutsRoot });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogsRoot });
    },
    onError: (error) => {
      toast.error(error.message);
      // Another admin may have been faster.
      queryClient.invalidateQueries({ queryKey: queryKeys.adminPayoutsRoot });
    },
  });
  const list = payouts.data?.content ?? [];
  const wrongBooks = report.data?.filter((row) => row.orderDifference !== 0 || row.payoutDifference !== 0) ?? [];

  return (
    <>
      <PageHeader
        title="Payouts"
        description="A month is added up as soon as it ends. Skillora does not move money: send each payout at your bank, then record its reference here."
      />
      {wrongBooks.map((row) => (
        <p key={row.currency} role="alert" className="note p-4 leading-6 font-medium">
          The {row.currency} books do not agree. Do not send payouts before someone has checked them. Orders and ledger differ
          by {formatBalance(row.orderDifference, row.currency)}, payouts and ledger by{" "}
          {formatBalance(row.payoutDifference, row.currency)}.
        </p>
      ))}

      <Tabs
        value={status}
        onValueChange={(value) => {
          setStatus(value as PayoutStatus);
          setPage(0);
        }}
      >
        <TabsList>
          {tabs.map((tab) => <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {payouts.isLoading ? <PageSkeleton rows={4} /> : null}
      {payouts.isError ? <ErrorState message={payouts.error.message} onRetry={() => payouts.refetch()} /> : null}
      {payouts.isSuccess && !list.length ? (
        <EmptyState mood="sleeping" title="Nothing here" message={tabs.find((tab) => tab.value === status)!.empty} />
      ) : null}
      {list.length ? (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Month</TableHead>
                  <TableHead>Send to</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((item) => (
                  <PayoutRow key={item.payout.id} item={item} pending={act.isPending} onAct={act.mutate} />
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
      {payouts.data ? <Pager page={payouts.data} onPageChange={setPage} /> : null}

      {report.isError ? <ErrorState message={report.error.message} onRetry={() => report.refetch()} /> : null}
      {report.data?.map((row) => <Books key={row.currency} row={row} />)}
    </>
  );
}

function PayoutRow({ item, pending, onAct }: {
  item: AdminPayout;
  pending: boolean;
  onAct: (action: Action) => void;
}) {
  const { payout, payee } = item;
  const money = formatBalance(payout.amount, payout.currency);
  const month = formatMonth(payout.periodStart);
  const blocked = item.accountStatus !== "ACTIVE" ? item.accountStatus
    : item.reviewStatus === "SUSPENDED" ? item.reviewStatus : null;
  return (
    <TableRow>
      <TableCell>
        <div className="min-w-0">
          <p className="text-[15px] font-extrabold">{item.instructorName}</p>
          <p className="text-[13px] text-muted-foreground">{item.instructorEmail}</p>
          {blocked ? (
            <p className="text-[13px] font-medium text-destructive">This account is {blocked.toLowerCase()}</p>
          ) : null}
        </div>
      </TableCell>
      <TableCell className="whitespace-normal">
        <div>
          <p>{month}</p>
          <EntriesDialog payoutId={payout.id} title={`${item.instructorName}, ${month}`} />
        </div>
      </TableCell>
      <TableCell className="whitespace-normal">
        <div className="min-w-0">
          {payee ? (
            <>
              <p>{payee.bankName}</p>
              <p className="font-extrabold tabular-nums">{payee.accountNumber}</p>
              <p className="text-[13px]">{payee.accountHolder}</p>
            </>
          ) : <p className="text-[13px] font-medium text-destructive">No payout account yet</p>}
          {payout.status === "PENDING" && payee && item.payeeUpdatedAt ? (
            <p className="text-[13px] text-muted-foreground">Account saved {formatDate(item.payeeUpdatedAt)}</p>
          ) : null}
          {payout.returnedReason ? <p className="mt-1 text-[13px]">Not sent: {payout.returnedReason}</p> : null}
          {payout.status === "PAID" ? (
            <p className="text-[13px] text-muted-foreground">
              Sent {formatDate(payout.paidAt)}, reference {payout.transferReference}
            </p>
          ) : null}
        </div>
      </TableCell>
      <TableCell className="text-right text-[15px] font-extrabold tabular-nums">{money}</TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {payout.status === "PENDING" ? (
            <ConfirmActionDialog
              title={`Approve ${money} for ${item.instructorName}?`}
              description={payee
                ? `The money goes to ${payee.bankName} ${payee.accountNumber}, ${payee.accountHolder}. You still have to send it.`
                : undefined}
              confirmLabel="Approve payout"
              disabled={pending}
              onConfirm={() => onAct({ type: "approve", payoutId: payout.id })}
              trigger={<Button size="sm" disabled={pending || !payee}>Approve</Button>}
            />
          ) : null}
          {payout.status === "APPROVED" ? (
            <>
              <ReasonDialog
                title={`Record the payout of ${money}`}
                description={`Send exactly ${money} to ${payee?.bankName} ${payee?.accountNumber} first. This cannot be undone here.`}
                actionLabel="Record as paid"
                reasonLabel="Transfer reference"
                confirmLabel="Save reference"
                placeholder="The transaction number from your bank"
                variant="default"
                maxLength={150}
                disabled={pending}
                onConfirm={(text) => onAct({ type: "complete", payoutId: payout.id, text })}
              />
              <ReasonDialog
                title="Send this payout back to review?"
                description="Only if no money left your bank. The instructor sees the reason and can correct the account."
                actionLabel="Not sent"
                reasonLabel="Why did the transfer fail?"
                confirmLabel="Back to review"
                placeholder="The bank refused the account number..."
                disabled={pending}
                onConfirm={(text) => onAct({ type: "return", payoutId: payout.id, text })}
              />
            </>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}

function EntriesDialog({ payoutId, title }: { payoutId: number; title: string }) {
  const [open, setOpen] = React.useState(false);
  const [page, setPage] = React.useState(0);
  const entries = useQuery({
    queryKey: queryKeys.adminPayoutEntries(payoutId, page),
    queryFn: () => adminApi.payoutEntries(payoutId, page),
    enabled: open,
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="link" size="sm" className="px-0">See the sales</Button></DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>These sales and refunds add up to the payout.</DialogDescription>
        </DialogHeader>
        {entries.isLoading ? <PageSkeleton rows={1} /> : null}
        {entries.isError ? <ErrorState message={entries.error.message} onRetry={() => entries.refetch()} /> : null}
        {entries.data ? <RevenueTable entries={entries.data.content} /> : null}
        {entries.data ? <Pager page={entries.data} onPageChange={setPage} /> : null}
      </DialogContent>
    </Dialog>
  );
}

/** Every amount since the first sale, to compare with the bank statements. */
function Books({ row }: { row: PayoutReport }) {
  const lines: Array<[label: string, amount: number, strong?: boolean]> = [
    ["Learners paid, after refunds", row.gross, true],
    ["Skillora's share", row.platformFee],
    ["Gateway fees charged to instructors", row.gatewayFee],
    ["Tax withheld", row.tax],
    ["Instructors' share", row.instructorShare, true],
    ["Not closed yet", row.notClosed],
    ["To review", row.pending],
    ["To send", row.approved],
    ["Paid", row.paid],
  ];
  return (
    <Card>
      <CardContent>
        <h2 className="text-xl font-extrabold">{row.currency} since the first sale</h2>
        <dl className="mt-3 [&>div+div]:border-t-[1.5px] [&>div+div]:border-dashed">
          {lines.map(([label, amount, strong]) => (
            <div key={label} className={`flex items-baseline justify-between gap-4 py-2.5 ${strong ? "font-extrabold" : "pl-5"}`}>
              <dt>{label}</dt>
              <dd className="tabular-nums">{formatBalance(amount, row.currency)}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
