"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ResendVerificationButton } from "@/components/email-verification-banner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { authApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

/** Waits for a click so mail scanners that open the link cannot use up the single-use token. */
export function VerifyEmail({ token }: { token?: string }) {
  const queryClient = useQueryClient();
  const { data: user } = useQuery({ queryKey: queryKeys.me, queryFn: () => authApi.me(), retry: false });
  const verify = useMutation({
    mutationFn: (value: string) => authApi.verifyEmail(value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
      queryClient.invalidateQueries({ queryKey: queryKeys.instructorApplication });
    },
  });

  if (verify.isSuccess || (user?.emailVerified && !token)) {
    return (
      <>
        <Alert><AlertDescription>Your email is verified.</AlertDescription></Alert>
        <Button asChild className="w-full">
          {user ? (
            <Link href={user.roles.includes("INSTRUCTOR") ? "/instructor" : "/"}>Continue</Link>
          ) : (
            <Link href="/login">Sign in</Link>
          )}
        </Button>
      </>
    );
  }

  return (
    <>
      {verify.isError ? (
        <Alert variant="destructive"><AlertDescription>{(verify.error as Error).message}</AlertDescription></Alert>
      ) : null}
      {token ? (
        <Button className="w-full" disabled={verify.isPending} onClick={() => verify.mutate(token)}>
          {verify.isPending ? "Verifying" : "Verify email"}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">Open this page from the link in your verification email.</p>
      )}
      {verify.isError || !token ? (
        user ? <ResendVerificationButton /> : (
          <p className="text-sm text-muted-foreground">
            <Link href="/login?next=/verify-email" className="font-extrabold text-foreground underline decoration-gold decoration-[3px] underline-offset-4">Sign in</Link> to request a new link.
          </p>
        )
      ) : null}
    </>
  );
}
