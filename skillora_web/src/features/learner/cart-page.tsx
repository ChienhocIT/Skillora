"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Mascot } from "@/components/art";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { CourseThumbnail } from "@/components/course-thumbnail";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { commerceApi } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

export function CartPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [couponInput, setCouponInput] = React.useState("");
  const [couponCode, setCouponCode] = React.useState("");

  const cart = useQuery({ queryKey: queryKeys.cart, queryFn: () => commerceApi.getCart() });
  const items = cart.data?.items ?? [];
  const currency = cart.data?.currency;

  // The server prices the coupon. A changed cart is a new key, so the discount is worked out again.
  const coupon = useQuery({
    queryKey: queryKeys.cartCoupon(couponCode, items.map((item) => item.courseId)),
    queryFn: () => commerceApi.validateCoupon(couponCode),
    enabled: Boolean(couponCode) && items.length > 0,
    retry: false,
    staleTime: 0,
  });
  const discount = couponCode ? coupon.data : undefined;

  const remove = useMutation({
    mutationFn: (courseId: number) => commerceApi.removeFromCart(courseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      toast.success("Removed from cart");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const checkout = useMutation({
    mutationFn: () => commerceApi.checkout({ couponCode: discount ? couponCode : undefined }),
    onSuccess: (order) => {
      toast.success("Order created");
      queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      queryClient.invalidateQueries({ queryKey: queryKeys.ordersRoot });
      router.push(`/orders/${order.id}`);
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const subtotal = Number(cart.data?.subtotal ?? 0);
  const total = Number(discount?.totalAmount ?? cart.data?.total ?? subtotal);

  return (
    <MarketplaceLayout>
      <PageHeader title="Your cart" description="Check your courses, then create the order. You pay on the next page." />

      {cart.isLoading ? <PageSkeleton rows={4} /> : null}
      {cart.isError ? <ErrorState message={cart.error.message} onRetry={() => cart.refetch()} /> : null}
      {cart.isSuccess && items.length === 0 ? (
        <EmptyState
          who="pencil"
          mood="surprised"
          title="Your cart is empty"
          message="Add a course you like and it will wait for you here."
          action={
            <Button asChild>
              <Link href="/">Browse courses</Link>
            </Button>
          }
        />
      ) : null}

      {items.length > 0 ? (
        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_350px]">
          <section className="sticker px-5 sm:px-6" aria-label="Selected courses">
            <ul>
              {items.map((item) => (
                <li key={item.courseId} className="dashed-rule flex items-center gap-4 py-5 first:border-t-0">
                  <Link
                    href={`/courses/${item.courseId}`}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="relative aspect-2/1 w-[28%] shrink-0 overflow-hidden rounded-xl border-2 border-stroke max-sm:hidden"
                  >
                    <CourseThumbnail src={item.thumbnailUrl} title={item.title} sizes="210px" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/courses/${item.courseId}`} className="line-clamp-2 text-lg leading-snug font-extrabold decoration-gold decoration-[3px] underline-offset-4 hover:underline">
                      {item.title}
                    </Link>
                    <p className="mt-1.5 flex items-baseline gap-2.5 text-base font-extrabold">
                      {formatMoney(item.discountPrice ?? item.price, item.currency)}
                      {item.discountPrice ? <s className="text-[13px] font-medium text-muted-foreground">{formatMoney(item.price, item.currency)}</s> : null}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => remove.mutate(item.courseId)}
                    disabled={remove.isPending}
                    aria-label={`Remove ${item.title}`}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          </section>

          <aside className="sticker sticker-honey relative grid gap-5 p-6 lg:sticky lg:top-28" aria-label="Order summary">
            <Mascot who="pencil" className="absolute -top-13 right-5 w-20 max-lg:hidden" />
            <h2 className="text-xl font-extrabold">Order summary</h2>

            {discount ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border-[1.7px] border-dashed border-coal bg-white/60 py-1.5 pr-1.5 pl-3.5">
                <p className="min-w-0 truncate text-sm font-extrabold">{couponCode} applied</p>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove coupon ${couponCode}`}
                  onClick={() => {
                    setCouponCode("");
                    setCouponInput("");
                  }}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <form
                className="flex items-start gap-2.5"
                onSubmit={(event) => {
                  event.preventDefault();
                  const code = couponInput.trim().toUpperCase();
                  if (code && code === couponCode) coupon.refetch();
                  setCouponCode(code);
                }}
              >
                <Field label="Coupon code" error={couponCode ? coupon.error?.message : undefined} className="flex-1">
                  {(control) => (
                    <Input
                      {...control}
                      value={couponInput}
                      onChange={(event) => setCouponInput(event.target.value)}
                      placeholder="Enter coupon code"
                      autoComplete="off"
                      className="bg-white uppercase placeholder:normal-case"
                    />
                  )}
                </Field>
                <Button type="submit" variant="ink" className="mt-7" disabled={!couponInput.trim() || coupon.isFetching}>
                  Apply
                </Button>
              </form>
            )}

            <dl className="dashed-rule grid grid-cols-[1fr_auto] items-baseline gap-y-2.5 pt-5 text-[15px]">
              <dt>
                {items.length} {items.length === 1 ? "course" : "courses"}
              </dt>
              <dd className="text-right tabular-nums">{formatMoney(subtotal, currency)}</dd>
              {discount ? (
                <>
                  <dt>Discount</dt>
                  <dd className="text-right font-extrabold tabular-nums">-{formatMoney(discount.discountAmount, currency)}</dd>
                </>
              ) : null}
              <dt className="pt-1 text-base font-extrabold">Total</dt>
              <dd className="text-right text-2xl font-extrabold tracking-[-0.05em] tabular-nums">{formatMoney(total, currency)}</dd>
            </dl>

            <Button size="lg" variant="ink" className="w-full" disabled={checkout.isPending || coupon.isFetching} onClick={() => checkout.mutate()}>
              Proceed to Checkout <ArrowRight aria-hidden="true" />
            </Button>
          </aside>
        </div>
      ) : null}
    </MarketplaceLayout>
  );
}
