import { formatMoney } from "@/lib/format";
import type { Refund, RefundReason } from "@/lib/types";

export const refundReasonLabel: Record<RefundReason, string> = {
  CHANGE_OF_MIND: "Changed their mind",
  COURSE_REMOVED: "Course removed or faulty",
  PAID_AFTER_CLOSED: "Paid after the order closed",
  DUPLICATE_PAYMENT: "Paid twice",
};

/** Tells a customer where their refund stands. */
export function refundMessage(refund: Refund) {
  const money = formatMoney(refund.amount, refund.currency);
  switch (refund.status) {
    case "REQUESTED":
      return `Refund of ${money} requested. An admin is reviewing it.`;
    case "APPROVED":
      return `We will return ${money} to your original payment method.`;
    case "REJECTED":
      return `Refund request declined: ${refund.adminNote ?? "no reason given"}`;
    case "COMPLETED":
      return `We returned ${money} to your original payment method. Reference: ${refund.gatewayRefundReference}`;
  }
}
