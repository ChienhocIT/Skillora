import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { commerceApi } from "@/lib/api";
import { externalUrl } from "@/lib/safe-url";

/** Opens the payment page of the chosen gateway for an order. */
export function useStartPayment(orderId: number) {
  return useMutation({
    mutationFn: (gateway: "vnpay" | "momo") => commerceApi.createPayment(gateway, orderId),
    onSuccess: (payment) => {
      const payUrl = externalUrl(payment.payUrl);
      if (payUrl) window.location.href = payUrl;
      else toast.error("The payment page could not be opened. Try again.");
    },
    onError: (error) => toast.error((error as Error).message),
  });
}
