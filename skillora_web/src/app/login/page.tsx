import Link from "next/link";

import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "@/features/auth/auth-forms";
import { Button } from "@/components/ui/button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;

  return (
    <AuthCard who="pencil" greeting="Good to see you again."
      title="Sign in"
      description="Access your courses, teaching workspace, or admin review queue."
      footer={
        <>
          New to Skillora?{" "}
          <Link href="/register" className="font-extrabold text-foreground underline decoration-gold decoration-[3px] underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={params.next} />
      {process.env.OAUTH_GOOGLE_ENABLED === "true" ? (
        <Button asChild variant="outline" className="mt-4 w-full">
          <a href="/api/oauth2/google">Sign in with Google</a>
        </Button>
      ) : null}
    </AuthCard>
  );
}

