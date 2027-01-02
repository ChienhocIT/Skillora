"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";

import { StarRating } from "@/components/course-card";
import { CourseThumbnail } from "@/components/course-thumbnail";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { commerceApi } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { flyToCart } from "@/lib/motion";
import { queryKeys } from "@/lib/query-keys";

export function WishlistPage() {
  const queryClient = useQueryClient();

  const wishlist = useQuery({
    queryKey: queryKeys.wishlist,
    queryFn: () => commerceApi.getWishlist(),
  });

  const remove = useMutation({
    mutationFn: (courseId: number) => commerceApi.removeFromWishlist(courseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.wishlist });
      toast.success("Removed from wishlist");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const addToCart = useMutation({
    mutationFn: (courseId: number) => commerceApi.addToCart(courseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      toast.success("Added to cart");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const items = wishlist.data ?? [];

  return (
    <MarketplaceLayout>
      <PageHeader title="Wishlist" description="Courses you want to come back to." />
      {wishlist.isLoading ? <PageSkeleton rows={4} /> : null}
      {wishlist.isError ? <ErrorState message={wishlist.error.message} onRetry={() => wishlist.refetch()} /> : null}
      {wishlist.isSuccess && items.length === 0 ? (
        <EmptyState
          who="bulb"
          mood="thinking"
          title="Nothing saved yet"
          message="Tap the heart on a course to keep it here."
          action={
            <Button asChild>
              <Link href="/">Browse courses</Link>
            </Button>
          }
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {items.map((item) => (
          <article key={item.courseId} className="course-card sticker flex flex-col overflow-hidden sm:flex-row">
            <div className="relative aspect-2/1 shrink-0 overflow-hidden border-stroke bg-muted max-sm:border-b-2 sm:aspect-auto sm:w-[36%] sm:border-r-2">
              <CourseThumbnail src={item.thumbnailUrl} title={item.title} sizes="(min-width: 640px) 220px, 92vw" className="course-card-image" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-5">
              <h2 className="text-lg leading-snug font-extrabold">
                <Link href={`/courses/${item.slug ?? item.courseId}`} className="line-clamp-2 decoration-gold decoration-[3px] underline-offset-4 hover:underline">
                  {item.title}
                </Link>
              </h2>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                <span>{item.instructorName}</span>
                <StarRating rating={item.avgRating} count={item.totalReviews} />
              </div>
              <p className="dashed-rule mt-auto flex items-baseline gap-2.5 pt-3 text-lg font-extrabold">
                {formatMoney(item.discountPrice ?? item.price, item.currency)}
                {item.discountPrice ? <s className="text-[13px] font-medium text-muted-foreground">{formatMoney(item.price, item.currency)}</s> : null}
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Button
                  size="sm"
                  disabled={addToCart.isPending}
                  onClick={(event) => {
                    const button = event.currentTarget;
                    addToCart.mutate(item.courseId, { onSuccess: () => flyToCart(button) });
                  }}
                >
                  <ShoppingCart aria-hidden="true" /> Add to cart
                </Button>
                <Button size="sm" variant="outline" onClick={() => remove.mutate(item.courseId)} disabled={remove.isPending} aria-label={`Remove ${item.title} from wishlist`}>
                  Remove
                </Button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </MarketplaceLayout>
  );
}
