"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";

import { PupilTracker } from "@/components/art/pupil-tracker";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
        <PupilTracker />
        <Toaster
          closeButton
          position="top-right"
          // Below the header, so it does not cover the cart.
          offset={{ top: 88, right: 20 }}
          mobileOffset={{ top: 80, left: 12, right: 12 }}
          toastOptions={{
            unstyled: true,
            classNames: {
              toast:
                "sticker flex w-[var(--width)] items-start gap-3 bg-mint-soft px-4 py-3.5 font-sans text-sm text-coal [&_[data-icon]]:mt-0.5",
              title: "font-extrabold leading-snug",
              description: "mt-1 text-[13px] leading-snug",
              error: "bg-[#ffcbcb]",
              warning: "bg-note",
              info: "bg-sky-soft",
              closeButton:
                "order-last ml-auto grid size-7 shrink-0 place-items-center rounded-full border-2 border-coal bg-white [&_svg]:size-3.5",
            },
          }}
        />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

