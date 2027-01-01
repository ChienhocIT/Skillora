"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { Field } from "@/components/field";
import { MetricCard } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { RevenueTable } from "@/components/revenue-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { instructorApi } from "@/lib/api";
import { formatBalance, formatDate, formatDay, formatMonth } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { Earnings, EarningsBalance, Payout, PayoutAccount, RevenueEntry } from "@/lib/types";

export function EarningsPage() {
  const earnings = useQuery({ queryKey: queryKeys.earnings, queryFn: instructorApi.earnings });
  const data = earnings.data;

  return (
    <AppShell>
      <PageHeader title="Earnings" description={data ? howItWorks(data) : "What you earn from your courses."} />
      {earnings.isLoading ? <PageSkeleton rows={4} /> : null}
      {earnings.isError ? <ErrorState message={earnings.error.message} onRetry={() => earnings.refetch()} /> : null}
      {data ? (
        <>
          {data.balances.map((balance) => (
            <Balance key={balance.currency} balance={balance} earnings={data} />
          ))}
          <AccountCard account={data.payoutAccount} />
          {data.balances.length ? <History /> : (
            <EmptyState
              who="pencil"
              mood="sleeping"
              title="No sales yet"
              message="When someone buys one of your courses, the sale and your share of it appear here."
            />
          )}
        </>
      ) : null}
    </AppShell>
  );
}

function howItWorks(data: Earnings) {
  const costs = [`Skillora keeps ${data.platformFeePercent}% of the price a learner paid`];
  if (data.gatewayFeePercent > 0) costs.push(`${data.gatewayFeePercent}% covers the payment gateway`);
  if (data.taxPercent > 0) costs.push(`${data.taxPercent}% tax is withheld from what is left`);
  return `${costs.join(", ")}. The rest is yours, paid once a month.`;
}

function Balance({ balance, earnings }: { balance: EarningsBalance; earnings: Earnings }) {
  const money = (value: number) => formatBalance(value, balance.currency);
  return (
    <section aria-label={`Balance in ${balance.currency}`} className="grid gap-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <MetricCard
          title="In the refund period"
          value={money(balance.inRefundWindow)}
          detail={`Learners can return a course for ${earnings.refundWindowDays} days`}
          badge="shield"
        />
        <MetricCard
          title="For the next payout"
          value={money(balance.ready)}
          detail={`This month closes on ${formatDay(earnings.nextClosingDate)}`}
          badge="sun"
        />
        <MetricCard title="On its way" value={money(balance.beingPaid)} detail="Closed, not sent yet" badge="plane" />
        <MetricCard title="Paid to you" value={money(balance.paid)} detail="Since your first sale" badge="cup" />
      </div>
      {balance.ready < 0 ? (
        <p className="note p-4 leading-6">
          A course was refunded after we had paid you for it. We take {money(-balance.ready)} off your next sales, so you do
          not have to send anything back.
        </p>
      ) : null}
    </section>
  );
}

function AccountCard({ account }: { account?: PayoutAccount | null }) {
  const complete = account?.bankName && account.accountHolder;
  return (
    <section className="note grid items-center gap-x-5 gap-y-4 p-5 sm:grid-cols-[1fr_auto]">
      <div className="min-w-0">
        <h2 className="text-lg font-extrabold">Payout account</h2>
        {complete ? (
          <>
            <p className="mt-1 leading-6">
              {account.bankName}, account ending in {account.accountEnding}, held by {account.accountHolder}
            </p>
            {account.updatedAt ? <p className="text-[13px]">Saved {formatDate(account.updatedAt)}</p> : null}
          </>
        ) : (
          <p className="mt-1 leading-6">Tell us where to send your money. We cannot pay you before that.</p>
        )}
      </div>
      <AccountDialog change={Boolean(complete)} />
    </section>
  );
}

function AccountDialog({ change }: { change: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const save = useMutation({
    mutationFn: instructorApi.savePayoutAccount,
    onSuccess: () => {
      toast.success("Payout account saved");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.earnings });
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        save.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant={change ? "outline" : "default"}>{change ? "Change account" : "Add account"}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Payout account</DialogTitle>
          <DialogDescription>
            Payouts approved from now on go to this account. A payout that is already being sent keeps the old one.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            save.mutate({
              bankName: String(form.get("bankName")),
              accountNumber: String(form.get("accountNumber")),
              accountHolder: String(form.get("accountHolder")),
            });
          }}
        >
          <Field label="Bank or wallet">
            {(control) => <Input {...control} name="bankName" required maxLength={100} placeholder="Vietcombank" />}
          </Field>
          <Field label="Account number" hint="6 to 34 letters or digits. For a wallet, enter its phone number.">
            {(control) => (
              <Input
                {...control}
                name="accountNumber"
                required
                maxLength={42}
                pattern="\s*[0-9A-Za-z]( ?[0-9A-Za-z]){5,33}\s*"
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Account holder" hint="Exactly as the bank writes it.">
            {(control) => <Input {...control} name="accountHolder" required maxLength={150} autoComplete="off" />}
          </Field>
          {save.isError ? <p role="alert" className="text-sm font-medium text-destructive">{save.error.message}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>Save account</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function entryState(entry: RevenueEntry) {
  if (entry.payoutId) return `In payout #${entry.payoutId}`;
  if (new Date(entry.availableAt) > new Date()) return `Refund period ends ${formatDate(entry.availableAt)}`;
  return "For the next payout";
}

function History() {
  const [tab, setTab] = React.useState("sales");
  const [salesPage, setSalesPage] = React.useState(0);
  const [payoutPage, setPayoutPage] = React.useState(0);
  const sales = useQuery({
    queryKey: queryKeys.earningsEntries(salesPage),
    queryFn: () => instructorApi.earningsEntries(salesPage),
  });
  const payouts = useQuery({
    queryKey: queryKeys.earningsPayouts(payoutPage),
    queryFn: () => instructorApi.payouts(payoutPage),
  });
  const active = tab === "sales" ? sales : payouts;

  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-6">
      <TabsList>
        <TabsTrigger value="sales">Sales and refunds</TabsTrigger>
        <TabsTrigger value="payouts">Payouts</TabsTrigger>
      </TabsList>
      {active.isLoading ? <PageSkeleton rows={2} /> : null}
      {active.isError ? <ErrorState message={active.error.message} onRetry={() => active.refetch()} /> : null}
      <TabsContent value="sales">
        {sales.data?.content.length ? (
          <Card>
            <CardContent><RevenueTable entries={sales.data.content} shareLabel="You earn" state={entryState} /></CardContent>
          </Card>
        ) : null}
        {sales.data ? <Pager page={sales.data} onPageChange={setSalesPage} /> : null}
      </TabsContent>
      <TabsContent value="payouts">
        {payouts.isSuccess && !payouts.data.content.length ? (
          <EmptyState
            mood="sleeping"
            title="No payouts yet"
            message="On the first day of each month we add up the sales whose refund period has ended."
          />
        ) : null}
        {payouts.data?.content.length ? (
          <Card>
            <CardContent><PayoutTable payouts={payouts.data.content} /></CardContent>
          </Card>
        ) : null}
        {payouts.data ? <Pager page={payouts.data} onPageChange={setPayoutPage} /> : null}
      </TabsContent>
    </Tabs>
  );
}

function PayoutTable({ payouts }: { payouts: Payout[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Month</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payouts.map((payout) => (
          <TableRow key={payout.id}>
            <TableCell>
              <div>
                <p className="text-[15px] font-extrabold">{formatMonth(payout.periodStart)}</p>
                <p className="text-[13px] text-muted-foreground">Payout #{payout.id}</p>
              </div>
            </TableCell>
            <TableCell className="whitespace-normal">
              <div>
                <Badge variant={payout.status === "PAID" ? "mint" : "default"}>
                  {{ PENDING: "Waiting for review", APPROVED: "Being sent", PAID: "Paid" }[payout.status]}
                </Badge>
                {payout.returnedReason ? (
                  <p className="mt-1.5 text-[13px] font-medium text-destructive">
                    The transfer did not go through: {payout.returnedReason}. Check your payout account.
                  </p>
                ) : null}
                {payout.status === "PAID" ? (
                  <p className="mt-1.5 text-[13px] text-muted-foreground">
                    {formatDate(payout.paidAt)}, reference {payout.transferReference}
                  </p>
                ) : null}
              </div>
            </TableCell>
            <TableCell className="text-right text-[15px] font-extrabold tabular-nums">
              {formatBalance(payout.amount, payout.currency)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
