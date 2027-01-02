import { MarketplaceLayout } from "@/components/marketplace-layout";

export default function PrivacyPage() {
  return (
    <MarketplaceLayout>
      <article className="sticker mx-auto w-full max-w-[760px] p-6 md:p-10">
        <div className="space-y-5">
          <h1 className="text-3xl leading-tight font-extrabold tracking-[-0.045em] md:text-4xl">Privacy policy</h1>
          <p className="text-muted-foreground">
            Skillora uses account, course, order, and learning-progress data to provide the platform experience.
            Replace this page with reviewed legal copy before production launch.
          </p>
          <section className="space-y-3 text-[15px] leading-7 text-muted-foreground">
            <h2 className="pt-4 text-xl font-extrabold text-foreground">Data we use</h2>
            <p>
              We process profile information, enrollments, payment status, quiz attempts, submissions, reviews,
              notifications, and support chat messages.
            </p>
            <h2 className="pt-4 text-xl font-extrabold text-foreground">Security</h2>
            <p>
              Authentication tokens, payment callbacks, and admin actions are protected by backend validation,
              role checks, audit logs, and rate limits.
            </p>
            <h2 className="pt-4 text-xl font-extrabold text-foreground">Contact</h2>
            <p>For privacy requests, contact the Skillora platform operator configured for your deployment.</p>
          </section>
        </div>
      </article>
    </MarketplaceLayout>
  );
}
