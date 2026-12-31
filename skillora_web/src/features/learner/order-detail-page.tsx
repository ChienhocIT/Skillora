"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CreditCard, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import { refundMessage } from "@/components/refund-notice";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useStartPayment } from "@/hooks/use-start-payment";
import { commerceApi } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { Order, OrderItem, Refund } from "@/lib/types";
import { cn } from "@/lib/utils";

export function OrderDetailPage({ orderId }: { orderId: number }) {
  const queryClient = useQueryClient();
  const order = useQuery({
    queryKey: queryKeys.order(orderId),
    queryFn: () => commerceApi.getOrder(orderId),
  });

  const pay = useStartPayment(orderId);

  const cancel = useMutation({
    mutationFn: () => commerceApi.cancelOrder(orderId),
    onSuccess: () => {
      toast.success("Order cancelled");
      queryClient.invalidateQueries({ queryKey: queryKeys.order(orderId) });
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const requestRefund = useMutation({
    mutationFn: ({ itemId, reason }: { itemId: number; reason: string }) =>
      commerceApi.requestRefund(orderId, itemId, reason),
    onSuccess: () => {
      toast.success("Refund requested");
      queryClient.invalidateQueries({ queryKey: queryKeys.order(orderId) });
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const orderData = order.data;
  const extraPayments = orderData?.refunds?.filter((refund) => !refund.orderItemId) ?? [];

  return (
    <MarketplaceLayout>
      <Button asChild variant="link" size="sm" className="-mb-3 w-fit px-0">
        <Link href="/orders">
          <ArrowLeft aria-hidden="true" /> Your orders
        </Link>
      </Button>
      <PageHeader
        title={`Order #${orderId}`}
        description={orderData ? `Placed ${formatDate(orderData.createdAt)}${orderData.paidAt ? `, paid ${formatDate(orderData.paidAt)}` : ""}` : undefined}
        actions={
          <Button variant="outline" onClick={() => order.refetch()} disabled={order.isFetching}>
            <RefreshCw aria-hidden="true" className={cn(order.isFetching && "animate-spin")} />
            Refresh status
          </Button>
        }
      />

      {order.isLoading ? <PageSkeleton rows={4} /> : null}
      {order.isError ? <ErrorState message={(order.error as Error).message} onRetry={() => order.refetch()} /> : null}

      {orderData ? (
        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_350px]">
          <div className="grid gap-7">
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>
                  <h2>Courses in this order</h2>
                </CardTitle>
                <StatusBadge status={orderData.status} />
              </CardHeader>
              <CardContent>
                <ul>
                  {orderData.items?.map((item) => (
                    <li key={item.courseId} className="dashed-rule flex items-start justify-between gap-4 py-4 first:border-t-0 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-base leading-snug font-extrabold">{item.title ?? item.courseTitleSnapshot}</p>
                        <ItemRefund
                          item={item}
                          refunds={orderData.refunds?.filter((refund) => refund.orderItemId === item.id) ?? []}
                          pending={requestRefund.isPending}
                          onRequest={(reason) => requestRefund.mutate({ itemId: item.id!, reason })}
                        />
                      </div>
                      <span className="shrink-0 text-base font-extrabold tabular-nums">
                        {formatMoney(item.finalPrice ?? item.price, orderData.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {extraPayments.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Payment we could not accept</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2">
                  {extraPayments.map((refund) => (
                    <p key={refund.id} className="leading-6">
                      {refund.reason === "PAID_AFTER_CLOSED"
                        ? "Your money arrived after this order had closed. "
                        : "This order was paid more than once. "}
                      {refundMessage(refund)}
                    </p>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </div>

          <aside aria-label="Payment" className="sticker sticker-honey grid gap-5 p-6 lg:sticky lg:top-28">
            <div>
              <h2 className="text-[15px] font-medium">Total</h2>
              <p className="text-3xl font-extrabold tracking-[-0.055em] tabular-nums">{formatMoney(orderData.totalAmount, orderData.currency)}</p>
            </div>
            {orderData.status === "PENDING" ? (
              <div className="grid gap-3">
                <Button size="lg" variant="ink" disabled={pay.isPending} onClick={() => pay.mutate("vnpay")}>
                  <CreditCard aria-hidden="true" /> Pay with VNPay
                </Button>
                <Button size="lg" variant="outline" className="bg-white text-coal hover:bg-white" disabled={pay.isPending} onClick={() => pay.mutate("momo")}>
                  Pay with MoMo
                </Button>
                <div className="dashed-rule mt-2 pt-4 text-center">
                  <ConfirmActionDialog
                    title="Cancel this order?"
                    description="The order closes and can no longer be paid. You can add the courses to your cart again."
                    confirmLabel="Cancel order"
                    cancelLabel="Keep order"
                    variant="destructive"
                    onConfirm={() => cancel.mutate()}
                    trigger={
                      <Button variant="link" size="sm" disabled={cancel.isPending}>
                        Cancel order
                      </Button>
                    }
                  />
                </div>
              </div>
            ) : (
              <>
                <p className="dashed-rule pt-4 text-[15px] leading-6">{closedOrderMessage(orderData)}</p>
                {orderData.status === "PAID" ? (
                  <Button asChild variant="ink">
                    <Link href="/dashboard">Start learning</Link>
                  </Button>
                ) : null}
              </>
            )}
          </aside>
        </div>
      ) : null}
    </MarketplaceLayout>
  );
}

function closedOrderMessage(order: Order) {
  switch (order.status) {
    case "PAID":
      return "This order has been paid. Happy learning!";
    case "PARTIALLY_REFUNDED":
      return "This order was paid, and part of it has been refunded.";
    case "REFUNDED":
      return "This order has been fully refunded.";
    default:
      return "This order is closed and cannot be paid.";
  }
}

function ItemRefund({ item, refunds, pending, onRequest }: {
  item: OrderItem;
  refunds: Refund[];
  pending: boolean;
  onRequest: (reason: string) => void;
}) {
  const eligibility = item.refundEligibility;
  const hasOpenRefund = refunds.some((refund) => refund.status !== "REJECTED");
  return (
    <div className="mt-1.5 grid justify-items-start gap-2.5 text-[13px] leading-5 text-muted-foreground">
      {refunds.map((refund) => <p key={refund.id}>{refundMessage(refund)}</p>)}
      {eligibility?.eligible ? (
        <>
          <p>
            {eligibility.deadline
              ? `Refundable until ${formatDate(eligibility.deadline)} while you have opened at most ${eligibility.allowedLessons} lesson(s). Opened so far: ${eligibility.openedLessons}.`
              : "This course is no longer available, so you can ask for your money back."}
          </p>
          <ReasonDialog
            title="Request a refund"
            description="An admin reviews every request. Once approved, you lose access to this course and its certificate."
            actionLabel="Request refund"
            reasonLabel="Why do you want a refund?"
            confirmLabel="Send request"
            placeholder="e.g. The course covers a different topic..."
            variant="default"
            disabled={pending}
            onConfirm={onRequest}
          />
        </>
      ) : null}
      {eligibility && !eligibility.eligible && !hasOpenRefund ? <p>No refund: {eligibility.message}</p> : null}
    </div>
  );
}
