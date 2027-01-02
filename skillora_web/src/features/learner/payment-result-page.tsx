"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";

import { Mascot, type Character, type MascotMood } from "@/components/art";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { refundMessage } from "@/components/refund-notice";
import { useStartPayment } from "@/hooks/use-start-payment";
import { commerceApi } from "@/lib/api";
import { celebrate } from "@/lib/motion";
import { queryKeys } from "@/lib/query-keys";
import type { Order } from "@/lib/types";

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

  const retry = useStartPayment(numericOrderId ?? 0);

  // Confetti once, when the order turns out to be paid.
  const paid = order.data?.status === "PAID";
  React.useEffect(() => {
    if (paid) celebrate();
  }, [paid]);

  const canRetry = order.data?.status === "PENDING";
  const duplicateRefunds = order.data?.refunds?.filter((refund) => refund.reason === "DUPLICATE_PAYMENT") ?? [];

  return (
    <MarketplaceLayout>
      <section className="sticker mx-auto grid w-full max-w-[540px] justify-items-center gap-5 p-6 text-center sm:p-9">
        <Mascot {...art[view.tone]} className="w-44" />
        <div className="grid justify-items-center gap-2.5">
          <StatusBadge status={view.badge} />
          <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-[-0.045em] sm:text-4xl">{view.title}</h1>
          <p className="max-w-md leading-7 text-muted-foreground">{view.message}</p>
          {duplicateRefunds.map((refund) => (
            <p key={refund.id} className="note text-left leading-6">You paid twice. {refundMessage(refund)}</p>
          ))}
        </div>

        {order.isError ? (
          <div role="alert" className="grid justify-items-center gap-3">
            <p className="font-extrabold text-destructive">{order.error.message}</p>
            <Button variant="outline" onClick={() => order.refetch()}>Retry</Button>
          </div>
        ) : null}

        {hasValidOrderId || gateway || code ? (
          <div className="dashed-rule grid w-full gap-1 pt-5 text-sm text-muted-foreground">
            {hasValidOrderId ? <span>Order Reference: #{numericOrderId}</span> : null}
            {gateway ? <span>Gateway: {gateway}</span> : null}
            {code ? <span>Response code: {code}</span> : null}
            {order.data?.failureReason ? <span className="text-destructive">Reason: {order.data.failureReason}</span> : null}
          </div>
        ) : null}

        {canRetry ? (
          <div className="grid w-full gap-3 sm:grid-cols-2">
            <Button disabled={retry.isPending} onClick={() => retry.mutate("vnpay")}>
              <CreditCard aria-hidden="true" /> Retry VNPay
            </Button>
            <Button variant="secondary" disabled={retry.isPending} onClick={() => retry.mutate("momo")}>
              Retry MoMo
            </Button>
          </div>
        ) : null}

        <div className="flex w-full flex-wrap justify-center gap-3">
          <Button asChild variant={view.tone === "success" ? "default" : "outline"} className="flex-1 basis-36">
            <Link href="/dashboard">My Dashboard</Link>
          </Button>
          {hasValidOrderId ? (
            <Button asChild variant="outline" className="flex-1 basis-36">
              <Link href={`/orders/${numericOrderId}`}>View Order</Link>
            </Button>
          ) : null}
        </div>
      </section>
    </MarketplaceLayout>
  );
}

const art: Record<ResultView["tone"], { who: Character; mood: MascotMood }> = {
  success: { who: "bulb", mood: "celebrating" },
  waiting: { who: "owl", mood: "thinking" },
  failure: { who: "owl", mood: "sad" },
};
