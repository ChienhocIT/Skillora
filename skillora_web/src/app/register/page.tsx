import Link from "next/link";

import { AuthCard } from "@/components/auth-card";
import { RegisterForm } from "@/features/auth/auth-forms";

export default function RegisterPage() {
  return (
    <AuthCard who="bulb" mood="celebrating" greeting="Your next chapter starts here."
      title="Create account"
      description="Start as a learner or create an instructor workspace."
      footer={
        <>
          Already registered?{" "}
          <Link href="/login" className="font-extrabold text-foreground underline decoration-gold decoration-[3px] underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}

