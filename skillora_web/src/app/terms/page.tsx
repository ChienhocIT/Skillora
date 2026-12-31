import { MarketplaceLayout } from "@/components/marketplace-layout";

export default function TermsPage() {
  return (
    <MarketplaceLayout>
      <article className="sticker mx-auto w-full max-w-[760px] p-6 md:p-10">
        <div className="space-y-5">
          <h1 className="text-3xl leading-tight font-extrabold tracking-[-0.045em] md:text-4xl">Terms of service</h1>
          <p className="text-muted-foreground">
            These terms describe the baseline rules for using Skillora learning, instructor, and admin services.
            Production legal copy should be reviewed before public launch.
          </p>
          <section className="space-y-3 text-[15px] leading-7 text-muted-foreground">
            <h2 className="pt-4 text-xl font-extrabold text-foreground">Platform use</h2>
            <p>
              Learners may access enrolled courses for personal learning. Instructors are responsible for the
              accuracy and ownership of submitted course materials.
            </p>
            <h2 className="pt-4 text-xl font-extrabold text-foreground">Payments</h2>
            <p>
              Paid orders are confirmed after gateway verification. Pending orders can be retried without creating
              duplicate enrollments.
            </p>
            <h2 className="pt-4 text-xl font-extrabold text-foreground">Moderation</h2>
            <p>
              Skillora may reject or remove content that violates course quality, security, or platform policies.
            </p>
          </section>
        </div>
      </article>
    </MarketplaceLayout>
  );
}
