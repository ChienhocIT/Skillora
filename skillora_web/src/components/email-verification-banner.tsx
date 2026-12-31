"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MailWarning } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { authApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export function ResendVerificationButton() {
  const queryClient = useQueryClient();
  const resend = useMutation({
    mutationFn: () => authApi.resendVerification(),
    onSuccess: (data) => {
      if (data.emailVerified) {
        queryClient.invalidateQueries({ queryKey: queryKeys.me });
      }
    },
  });
  const devToken = resend.data?.verificationToken;

  return (
    <div className="space-y-2">
      <Button type="button" size="sm" variant="outline" disabled={resend.isPending} onClick={() => resend.mutate()}>
        {resend.isPending ? "Sending" : "Send a new link"}
      </Button>
      {resend.isSuccess && !resend.data.emailVerified ? (
        <p role="status" className="text-sm">
          A new link is on its way. Older links no longer work.
          {devToken ? (
            <>
              {" "}
              <Link className="underline" href={`/verify-email?token=${encodeURIComponent(devToken)}`}>
                Open the dev link
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
      {resend.isError ? <p className="text-sm text-destructive">{(resend.error as Error).message}</p> : null}
    </div>
  );
}

export function EmailVerificationBanner({ email }: { email: string }) {
  return (
    <Alert>
      <MailWarning aria-hidden="true" />
      <AlertTitle>Verify your email</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>
          Open the link we sent to <span className="font-extrabold">{email}</span> to confirm this address.
        </p>
        <ResendVerificationButton />
      </AlertDescription>
    </Alert>
  );
}
