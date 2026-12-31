"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";

import { MarketplaceLayout } from "@/components/marketplace-layout";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import { refundMessage } from "@/components/refund-notice";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { commerceApi } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { Order, OrderItem, PaymentCreateResponse, Refund } from "@/lib/types";

export function OrderDetailPage({ orderId }: { orderId: number }) {
  const queryClient = useQueryClient();
  const order = useQuery({
    queryKey: queryKeys.order(orderId),
    queryFn: () => commerceApi.getOrder(orderId),
  });

  const pay = useMutation({
    mutationFn: (gateway: "vnpay" | "momo") =>
      commerceApi.createPayment(gateway, orderId),
    onSuccess: (payment: PaymentCreateResponse) => {
      if (payment.payUrl) {
        window.location.href = payment.payUrl;
      } else {
        toast.error("Could not generate payment URL");
      }
    },
    onError: (error) => toast.error((error as Error).message),
  });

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
      <div className="mx-auto max-w-[1400px] px-4 py-8 md:px-6">
        <PageHeader
          title={`Order #${orderId}`}
          description="View order details and initiate secure payment."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => order.refetch()}
              disabled={order.isFetching}
            >
              <RefreshCw className={order.isFetching ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"} />
              Refresh Status
            </Button>
          }
        />

        {order.isLoading ? <PageSkeleton rows={4} /> : null}
        {order.isError ? (
          <ErrorState
            message={(order.error as Error).message}
            onRetry={() => order.refetch()}
          />
        ) : null}

        {orderData ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-6">
              {/* Items card */}
              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-base font-semibold">Items in Order</CardTitle>
                  <StatusBadge status={orderData.status} />
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="divide-y">
                    {orderData.items?.map((item) => (
                      <div
                        key={item.courseId}
                        className="flex justify-between items-start gap-4 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <p className="font-medium text-sm sm:text-base">
                            {item.title ?? item.courseTitleSnapshot}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Course ID: #{item.courseId}
                          </p>
                          <ItemRefund
                            item={item}
                            refunds={orderData.refunds?.filter((refund) => refund.orderItemId === item.id) ?? []}
                            pending={requestRefund.isPending}
                            onRequest={(reason) => requestRefund.mutate({ itemId: item.id!, reason })}
                          />
                        </div>
                        <span className="font-semibold text-sm sm:text-base shrink-0">
                          {formatMoney(item.finalPrice ?? item.price, orderData.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <Separator />
                  <div className="flex flex-wrap justify-between text-xs text-muted-foreground gap-2 pt-1">
                    <span>Order Date: {formatDate(orderData.createdAt)}</span>
                    {orderData.paidAt ? (
                      <span>Paid Date: {formatDate(orderData.paidAt)}</span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>

              {extraPayments.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">Payment we could not accept</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {extraPayments.map((refund) => (
                      <p key={refund.id}>
                        {refund.reason === "PAID_AFTER_CLOSED"
                          ? "Your money arrived after this order had closed. "
                          : "This order was paid more than once. "}
                        {refundMessage(refund)}
                      </p>
                    ))}
                  </CardContent>
                </Card>
              ) : null}

              {/* Actions card for pending orders */}
              {orderData.status === "PENDING" ? (
                <Card className="border-destructive/30 bg-destructive/5">
                  <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5">
                    <div className="space-y-1 text-center sm:text-left">
                      <p className="font-semibold text-sm">Need to cancel?</p>
                      <p className="text-xs text-muted-foreground">
                        You can cancel this pending order if you made a mistake or want to modify your cart.
                      </p>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => cancel.mutate()}
                      disabled={cancel.isPending}
                    >
                      <XCircle className="mr-2 h-4 w-4" />
                      Cancel Order
                    </Button>
                  </CardContent>
                </Card>
              ) : null}
            </div>

            <aside className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Payment Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-baseline">
                    <span className="text-sm text-muted-foreground">Total Amount</span>
                    <span className="text-xl font-bold text-foreground">
                      {formatMoney(orderData.totalAmount, orderData.currency)}
                    </span>
                  </div>

                  {orderData.status === "PENDING" ? (
                    <div className="grid gap-2 pt-2">
                      <Button
                        className="w-full"
                        disabled={pay.isPending}
                        onClick={() => pay.mutate("vnpay")}
                      >
                        <CreditCard className="mr-2 h-4 w-4" />
                        Pay with VNPay
                      </Button>
                      <Button
                        className="w-full"
                        variant="outline"
                        disabled={pay.isPending}
                        onClick={() => pay.mutate("momo")}
                      >
                        Pay with MoMo
                      </Button>
                    </div>
                  ) : (
                    <div className="rounded-md border p-3 text-center text-sm text-muted-foreground bg-muted/20">
                      {closedOrderMessage(orderData)}
                    </div>
                  )}

                  <Separator />

                  <div className="flex justify-center gap-2">
                    <Button asChild variant="ghost" size="sm" className="w-full">
                      <Link href="/orders">Order History</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </aside>
          </div>
        ) : null}
      </div>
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
    <div className="mt-2 space-y-2 text-xs text-muted-foreground">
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
