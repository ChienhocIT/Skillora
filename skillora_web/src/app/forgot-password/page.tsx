import Link from "next/link";

import { AuthCard } from "@/components/auth-card";
import { ForgotPasswordForm } from "@/features/auth/auth-forms";

export default function ForgotPasswordPage() {
  return (
    <AuthCard who="owl" mood="thinking" greeting="It happens. Let's get you back in."
      title="Reset password"
      description="Enter your email and Skillora will send a reset link when the account exists."
      footer={
        <Link href="/login" className="font-extrabold text-foreground underline decoration-gold decoration-[3px] underline-offset-4">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}

