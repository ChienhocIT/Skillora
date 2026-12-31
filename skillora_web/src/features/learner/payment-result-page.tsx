"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Clock, CreditCard } from "lucide-react";
import { toast } from "sonner";

import { MarketplaceLayout } from "@/components/marketplace-layout";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { refundMessage } from "@/components/refund-notice";
import { commerceApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { Order, PaymentCreateResponse } from "@/lib/types";

const isClosed = (order: Order) => order.status === "FAILED" || order.status === "CANCELLED";
const lateRefundOf = (order: Order) => order.refunds?.find((refund) => refund.reason === "PAID_AFTER_CLOSED");

type ResultView = { tone: "success" | "failure" | "waiting"; badge: string; title: string; message: string };

function resultView(order: Order | undefined, confirmingLatePayment: boolean): ResultView {
  if (order?.status === "PAID" || order?.status === "PARTIALLY_REFUNDED") {
    return {
      tone: "success", badge: order.status, title: "Payment Successful",
      message: "Your enrollment is confirmed! The courses are now available in your dashboard.",
    };
  }
  if (order?.status === "REFUNDED") {
    return {
      tone: "success", badge: order.status, title: "Order Refunded",
      message: "This order was paid and has been fully refunded.",
    };
  }
  const lateRefund = order && isClosed(order) ? lateRefundOf(order) : undefined;
  if (lateRefund) {
    return {
      tone: "waiting", badge: lateRefund.status === "COMPLETED" ? "REFUNDED" : "PAID",
      title: "We Received Your Payment",
      message: "This order had already closed when the money arrived, so the courses were not opened. "
        + refundMessage(lateRefund),
    };
  }
  if (confirmingLatePayment) {
    return {
      tone: "waiting", badge: "PENDING", title: "Checking Your Payment",
      message: "This order is closed, but the gateway reported a payment. We are waiting for its confirmation. "
        + "Any money we receive for a closed order is returned to you.",
    };
  }
  if (order && isClosed(order)) {
    return {
      tone: "failure", badge: "FAILED", title: "Payment Failed",
      message: "We couldn't process your payment and this order is closed. Add the courses to your cart to try again.",
    };
  }
  return {
    tone: "waiting", badge: "PENDING", title: "Pending Gateway Confirmation",
    message: "The gateway has not confirmed the transaction. Please wait or refresh to verify.",
  };
}

export function PaymentResultPage() {
  const params = useSearchParams();
  const orderId = params.get("orderId");
  const gateway = params.get("gateway");
  const code = params.get("code");
  const gatewayReportedPayment = ["PAID", "REVIEW"].includes(params.get("status") ?? "");
  const numericOrderId = orderId ? Number(orderId) : null;
  const hasValidOrderId = typeof numericOrderId === "number" && Number.isSafeInteger(numericOrderId) && numericOrderId > 0;

  /** The customer can return from the gateway before its confirmation reaches us. */
  const isConfirmingLatePayment = (current: Order) =>
    gatewayReportedPayment && isClosed(current) && !lateRefundOf(current);

  const order = useQuery({
    queryKey: queryKeys.order(numericOrderId),
    queryFn: () => commerceApi.getOrder(numericOrderId!),
    enabled: hasValidOrderId,
    refetchInterval: (query) => {
      const current = query.state.data;
      return current?.status === "PENDING" || (current && isConfirmingLatePayment(current)) ? 3000 : false;
    },
  });

  const view = resultView(order.data, order.data ? isConfirmingLatePayment(order.data) : false);

  const retry = useMutation({
    mutationFn: (selectedGateway: "vnpay" | "momo") =>
      commerceApi.createPayment(selectedGateway, numericOrderId!),
    onSuccess: (payment: PaymentCreateResponse) => {
      if (payment.payUrl) {
        window.location.href = payment.payUrl;
      } else {
        toast.error("Could not generate payment URL");
      }
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const canRetry = order.data?.status === "PENDING";
  const duplicateRefunds = order.data?.refunds?.filter((refund) => refund.reason === "DUPLICATE_PAYMENT") ?? [];

  return (
    <MarketplaceLayout>
      <div className="mx-auto max-w-[600px] px-4 py-12 md:py-16">
        <Card className="shadow-lg">
          <CardContent className="flex flex-col items-center justify-center gap-6 p-8 text-center">
            <div className="rounded-full border bg-muted p-4">
              {view.tone === "success" ? (
                <CheckCircle2 className="h-10 w-10 text-primary" />
              ) : view.tone === "failure" ? (
                <AlertCircle className="h-10 w-10 text-destructive" />
              ) : (
                <Clock className="h-10 w-10 text-muted-foreground" />
              )}
            </div>
            
            <div className="space-y-1">
              <span className="inline-block">
                <StatusBadge status={view.badge} />
              </span>
              <h1 className="text-2xl font-bold tracking-tight mt-2">
                {view.title}
              </h1>
              <p className="text-sm text-muted-foreground max-w-md">
                {view.message}
              </p>
              {duplicateRefunds.map((refund) => (
                <p key={refund.id} className="text-sm max-w-md">You paid twice. {refundMessage(refund)}</p>
              ))}
            </div>

            <div className="grid gap-1.5 text-xs text-muted-foreground bg-muted/30 w-full rounded-md p-3">
              {hasValidOrderId ? <span>Order Reference: #{numericOrderId}</span> : null}
              {gateway ? <span>Gateway: {gateway}</span> : null}
              {code ? <span>Response Code: {code}</span> : null}
              {order.data?.failureReason ? (
                <span className="text-destructive mt-1 block">Reason: {order.data.failureReason}</span>
              ) : null}
            </div>

            {order.isLoading ? <PageSkeleton rows={2} /> : null}
            
            {order.isError ? (
              <ErrorState
                message={(order.error as Error).message}
                onRetry={() => order.refetch()}
              />
            ) : null}

            {canRetry ? (
              <div className="grid gap-2 w-full pt-2 sm:grid-cols-2">
                <Button disabled={retry.isPending} onClick={() => retry.mutate("vnpay")}>
                  <CreditCard className="mr-2 h-4 w-4" />
                  Retry VNPay
                </Button>
                <Button variant="outline" disabled={retry.isPending} onClick={() => retry.mutate("momo")}>
                  Retry MoMo
                </Button>
              </div>
            ) : null}

            <Separator />

            <div className="flex flex-wrap gap-2 justify-center w-full">
              {hasValidOrderId ? (
                <Button asChild className="flex-1 min-w-[120px]">
                  <Link href={`/orders/${numericOrderId}`}>View Order</Link>
                </Button>
              ) : null}
              <Button asChild variant="outline" className="flex-1 min-w-[120px]">
                <Link href="/dashboard">My Dashboard</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </MarketplaceLayout>
  );
}
