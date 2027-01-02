import type { Metadata } from "next";

import { AuthCard } from "@/components/auth-card";
import { VerifyEmail } from "@/features/auth/verify-email";

// The URL carries a one-time token, so keep it out of Referer headers.
export const metadata: Metadata = { referrer: "no-referrer" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;

  return (
    <AuthCard who="bulb" mood="happy" greeting="One click and you're set." title="Verify your email" description="Confirm that this address belongs to your Skillora account.">
      <VerifyEmail token={params.token} />
    </AuthCard>
  );
}
