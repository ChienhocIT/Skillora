"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Clock, Heart, Star, UserRound } from "lucide-react";

import { CourseThumbnail } from "@/components/course-thumbnail";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWishlist } from "@/hooks/use-wishlist";
import { formatDuration, formatLevel, formatMoney, formatRating } from "@/lib/format";
import type { CourseSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StarRating({ rating, count }: { rating?: number | string | null; count?: number }) {
  const display = formatRating(rating);
  if (display === "New") return <Badge variant="mint">New</Badge>;

  return (
    <span className="inline-flex items-center gap-1.5 text-[13px]">
      <Star aria-hidden="true" className="size-4 fill-gold text-coal dark:text-stroke" strokeWidth={2.2} />
      <span className="sr-only">Rating</span>
      <span className="font-extrabold">{display}</span>
      {count ? <span className="text-muted-foreground">({count.toLocaleString("en-US")})</span> : null}
    </span>
  );
}

function WishlistButton({ course }: { course: CourseSummary }) {
  const wishlist = useWishlist();
  if (!wishlist.available) return null;
  const saved = wishlist.has(course.id);

  return (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label={`Save ${course.title} to wishlist`}
      aria-pressed={saved}
      disabled={wishlist.toggle.isPending}
      className="absolute top-2.5 right-2.5 z-10 max-md:min-w-11"
      onClick={() => wishlist.toggle.mutate({ courseId: course.id, save: !saved })}
    >
      <Heart key={String(saved)} className={cn("size-[1.05rem]", saved && "animate-heart fill-coral text-[#c72f49]")} strokeWidth={2.4} />
    </Button>
  );
}

export function CourseCard({ course, priority = false }: { course: CourseSummary; priority?: boolean }) {
  const price = course.discountPrice ?? course.price;

  return (
    <article className="course-card sticker relative flex h-full flex-col">
      <WishlistButton course={course} />
      <Link
        href={`/courses/${course.slug ?? course.id}`}
        className="flex flex-1 flex-col rounded-[inherit]"
      >
        <div className="relative aspect-2/1 overflow-hidden rounded-t-[19px] border-b-2 border-stroke bg-muted">
          <CourseThumbnail
            src={course.thumbnailUrl}
            title={course.title}
            priority={priority}
            sizes="(min-width: 1024px) 390px, (min-width: 640px) 45vw, 92vw"
            className="course-card-image"
          />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {course.level ? <Badge variant="outline" className="-rotate-3 bg-white text-coal">{formatLevel(course.level)}</Badge> : null}
            {course.status && course.status !== "PUBLISHED" ? <StatusBadge status={course.status} /> : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-2.5 px-[19px] pt-4 pb-3.5">
          <h3 className="line-clamp-2 text-[1.2rem] leading-snug font-extrabold">{course.title}</h3>
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate font-medium text-muted-foreground">{course.instructorName}</span>
            <StarRating rating={course.avgRating} count={course.totalReviews} />
          </div>
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Clock aria-hidden="true" className="size-[15px]" />
              {formatDuration(course.totalDurationSeconds)}
            </span>
            <span className="flex items-center gap-1.5">
              <BookOpen aria-hidden="true" className="size-[15px]" />
              {course.totalLessons ?? 0} lessons
            </span>
            {course.totalEnrollments ? (
              <span className="flex items-center gap-1.5">
                <UserRound aria-hidden="true" className="size-[15px]" />
                {course.totalEnrollments.toLocaleString("en-US")}
                <span className="sr-only">learners</span>
              </span>
            ) : null}
          </div>
          <div className="dashed-rule mt-auto flex items-center gap-2.5 pt-3">
            <span className="text-lg font-extrabold tracking-[-0.03em]">{formatMoney(price, course.currency)}</span>
            {course.discountPrice ? (
              <s className="text-[13px] text-muted-foreground">{formatMoney(course.price, course.currency)}</s>
            ) : null}
            <span aria-hidden="true" className="card-arrow coin ml-auto size-[2.1rem] bg-gold text-coal">
              <ArrowRight className="size-4" strokeWidth={2.8} />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
