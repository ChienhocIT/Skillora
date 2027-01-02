import Link from "next/link";

import { StateCard } from "@/components/data-state";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <MarketplaceLayout>
      <StateCard
        as="h1"
        who="pencil"
        mood="surprised"
        title="We could not find that page"
        message="It may have moved, or the link may have a typo. Start from the catalog and search again."
        action={
          <>
            <Button asChild>
              <Link href="/">Browse courses</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/help">Get help</Link>
            </Button>
          </>
        }
      />
    </MarketplaceLayout>
  );
}
