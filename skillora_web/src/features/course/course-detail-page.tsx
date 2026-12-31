"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, BookOpen, Check, ChevronDown, Clock, Globe, Heart, Lock, Play, ShoppingCart, ThumbsUp, Users } from "lucide-react";
import { toast } from "sonner";

import { AskAiButton } from "@/components/ask-ai-button";
import { StarRating } from "@/components/course-card";
import { CourseThumbnail } from "@/components/course-thumbnail";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { Pager } from "@/components/pager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { ReviewForm } from "@/features/course/review-form";
import { useWishlist } from "@/hooks/use-wishlist";
import { authApi, commerceApi, courseApi, emptyPage, learnerApi, reviewApi } from "@/lib/api";
import { formatDate, formatDuration, formatLevel, formatMoney } from "@/lib/format";
import { celebrate, flyToCart } from "@/lib/motion";
import { queryKeys } from "@/lib/query-keys";
import type { Review, Section } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CourseDetailPage({ idOrSlug }: { idOrSlug: string }) {
  const queryClient = useQueryClient();
  const [reviewPage, setReviewPage] = React.useState(0);
  const [showReviewForm, setShowReviewForm] = React.useState(false);
  const courseQuery = useQuery({
    queryKey: queryKeys.course(idOrSlug),
    queryFn: () => courseApi.getById(idOrSlug),
  });

  const courseId = courseQuery.data?.id;

  const sectionsQuery = useQuery({
    queryKey: queryKeys.sections(courseId),
    queryFn: () => courseApi.getSections(courseId!),
    enabled: Boolean(courseId),
    retry: false,
  });

  const reviewsQuery = useQuery({
    queryKey: queryKeys.reviews(courseId, reviewPage),
    queryFn: () =>
      courseApi.getReviews({ courseId, page: reviewPage, size: 10 }),
    enabled: Boolean(courseId),
  });

  const { data: user } = useQuery({
    queryKey: queryKeys.me,
    queryFn: () => authApi.me(),
    retry: false,
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.enrollments("me", { page: 0, size: 100 }),
    queryFn: () => learnerApi.enrollments({ page: 0, size: 100 }),
    enabled: Boolean(user),
    retry: false,
  });

  const wishlist = useWishlist();
  const myEnrollment = enrollmentsQuery.data?.content.find(
    (e) => e.courseId === courseId && (e.status === "ACTIVE" || e.status === "COMPLETED"),
  );

  // The list below shows one page. Look for this learner's own review separately, among the newest 100.
  const ownReviewQuery = useQuery({
    queryKey: ["own-review", courseId, user?.id],
    queryFn: async () => {
      const page = await courseApi.getReviews({ courseId, page: 0, size: 100 });
      return page.content.find((review) => review.userId === user!.id) ?? null;
    },
    enabled: Boolean(courseId && user && myEnrollment),
    retry: false,
  });

  const addCart = useMutation({
    mutationFn: () => commerceApi.addToCart(courseId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      toast.success("Course added to cart");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const enrollFree = useMutation({
    mutationFn: () => learnerApi.enroll(courseId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollmentsRoot });
      queryClient.invalidateQueries({ queryKey: queryKeys.learningDashboard });
      celebrate();
      toast.success("You are in. Start with the first lesson.");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const toggleReviewLike = useMutation({
    mutationFn: (review: Review) =>
      review.likedByMe ? reviewApi.unlike(review.id) : reviewApi.like(review.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reviews(courseId, reviewPage) });
    },
    onError: (error) => toast.error((error as Error).message),
  });

  if (courseQuery.isLoading) {
    return (
      <MarketplaceLayout>
        <PageSkeleton rows={4} />
      </MarketplaceLayout>
    );
  }

  if (courseQuery.isError || !courseQuery.data) {
    return (
      <MarketplaceLayout>
        <ErrorState message={courseQuery.error?.message} onRetry={() => courseQuery.refetch()} />
      </MarketplaceLayout>
    );
  }

  const course = courseQuery.data;
  const sections = sectionsQuery.data ?? [];
  const reviews = reviewsQuery.data ?? emptyPage<Review>();
  const price = course.discountPrice ?? course.price;
  const isFree = !price || Number(price) <= 0;
  const isStudent = user?.roles?.includes("STUDENT");
  const isOwner = Boolean(user && course.instructorId === user.id);
  const saved = wishlist.has(course.id);
  const totalLessons = sections.reduce((sum, s) => sum + (s.lessons?.length ?? 0), 0);
  const existingReview = ownReviewQuery.data ?? null;

  const priceTag = (
    <p className="flex flex-wrap items-baseline gap-x-3">
      <span className="text-[1.75rem] leading-tight font-extrabold tracking-[-0.055em] tabular-nums">{formatMoney(price, course.currency)}</span>
      {course.discountPrice ? <s className="text-sm text-muted-foreground">{formatMoney(course.price, course.currency)}</s> : null}
    </p>
  );

  const mainAction = myEnrollment ? (
    <Button asChild size="lg">
      <Link href={`/learn/${myEnrollment.id}`}>
        <Play aria-hidden="true" /> Go to course
      </Link>
    </Button>
  ) : isStudent ? (
    isFree ? (
      <Button size="lg" onClick={() => enrollFree.mutate()} disabled={enrollFree.isPending}>
        Enroll for free
      </Button>
    ) : (
      <Button
        size="lg"
        disabled={addCart.isPending}
        onClick={(event) => {
          const button = event.currentTarget;
          addCart.mutate(undefined, { onSuccess: () => flyToCart(button) });
        }}
      >
        <ShoppingCart aria-hidden="true" /> Add to cart
      </Button>
    )
  ) : isOwner ? (
    <Button asChild size="lg">
      <Link href={`/instructor/courses/${course.id}`}>Edit this course</Link>
    </Button>
  ) : user ? (
    <p className="text-sm font-medium text-muted-foreground">Sign in with a learner account to take this course.</p>
  ) : (
    <Button asChild size="lg">
      <Link href={`/login?next=${encodeURIComponent(`/courses/${idOrSlug}`)}`}>Sign in to enroll</Link>
    </Button>
  );

  return (
    <MarketplaceLayout>
      <nav aria-label="Breadcrumb" className="-mb-2 text-sm font-medium text-muted-foreground">
        <Link href="/" className="font-extrabold text-foreground underline decoration-gold decoration-[3px] underline-offset-4">
          All courses
        </Link>
        <span aria-hidden="true" className="mx-2.5">/</span>
        {course.categories?.[0]?.name ?? "Course"}
      </nav>

      <div className="grid items-start gap-x-10 gap-y-8 max-lg:pb-24 lg:grid-cols-[minmax(0,1fr)_350px]">
        <header>
          <div className="mb-4 flex flex-wrap gap-2">
            {course.level ? <Badge>{formatLevel(course.level)}</Badge> : null}
            {course.categories?.map((category) => (
              <Badge key={category.id} variant="lilac">
                {category.name}
              </Badge>
            ))}
          </div>
          <h1 className="text-[clamp(2rem,4.2vw,3.4rem)] leading-[1.08] font-extrabold tracking-[-0.06em] [overflow-wrap:anywhere]">{course.title}</h1>
          {course.subtitle ? <p className="mt-4 max-w-[60ch] text-lg leading-8 text-pretty">{course.subtitle}</p> : null}
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[15px] font-medium">
            {course.instructorName ? (
              <span className="flex items-center gap-2.5">
                <UserAvatar name={course.instructorName} className="size-9 text-xs" />
                {course.instructorId ? (
                  <Link href={`/instructors/${course.instructorId}`} className="font-extrabold underline decoration-gold decoration-[3px] underline-offset-4">
                    {course.instructorName}
                  </Link>
                ) : (
                  <span className="font-extrabold">{course.instructorName}</span>
                )}
              </span>
            ) : null}
            <StarRating rating={course.avgRating} count={course.totalReviews} />
            <span className="flex items-center gap-2 text-muted-foreground">
              <Users aria-hidden="true" className="size-[18px]" /> {(course.totalEnrollments ?? 0).toLocaleString("en-US")} learners
            </span>
          </div>
        </header>

        <aside aria-label="Enroll" className="lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="sticker overflow-hidden">
            <div className="relative aspect-video overflow-hidden border-b-2 border-stroke">
              <CourseThumbnail src={course.thumbnailUrl} title={course.title} priority sizes="(min-width: 1024px) 350px, 92vw" />
            </div>
            <div className="grid gap-5 p-6">
              <div className="grid gap-4 max-lg:hidden">
                {priceTag}
                {mainAction}
              </div>
              {(isStudent && !myEnrollment) || user ? (
                <div className="grid gap-3">
                  {isStudent && !myEnrollment ? (
                    <Button
                      variant="outline"
                      aria-pressed={saved}
                      onClick={() => wishlist.toggle.mutate({ courseId: course.id, save: !saved })}
                      disabled={wishlist.toggle.isPending}
                    >
                      <Heart key={String(saved)} aria-hidden="true" className={cn(saved && "animate-heart fill-coral text-[#c72f49]")} />
                      {saved ? "Saved" : "Save to wishlist"}
                    </Button>
                  ) : null}
                  <AskAiButton
                    size="default"
                    variant="secondary"
                    courseId={course.id}
                    label="Ask AI about this course"
                    prompt={`Help me understand whether "${course.title}" fits my goals. Summarize the learning path, prerequisites, and first steps.`}
                  />
                </div>
              ) : null}
              <ul className="dashed-rule grid gap-3 pt-5 text-sm font-medium first:border-t-0 first:pt-0">
                <li className="flex items-center gap-3">
                  <Clock aria-hidden="true" className="size-[18px]" /> {formatDuration(course.totalDurationSeconds)} of lessons
                </li>
                <li className="flex items-center gap-3">
                  <BookOpen aria-hidden="true" className="size-[18px]" /> {totalLessons} {totalLessons === 1 ? "lesson" : "lessons"}
                </li>
                <li className="flex items-center gap-3">
                  <Award aria-hidden="true" className="size-[18px]" /> Certificate when you finish
                </li>
                <li className="flex items-center gap-3">
                  <Globe aria-hidden="true" className="size-[18px]" /> {course.language ?? "English"}
                </li>
              </ul>
            </div>
          </div>
          {course.updatedAt ? <p className="mt-4 text-center text-[13px] text-muted-foreground">Last updated {formatDate(course.updatedAt)}</p> : null}
        </aside>

        <div className="grid min-w-0 gap-8">
          {course.outcomes?.length ? (
            <section className="sticker sticker-honey p-6 md:p-7">
              <h2 className="text-2xl font-extrabold">What you will learn</h2>
              <ul className="mt-4 grid gap-x-7 gap-y-3 sm:grid-cols-2">
                {course.outcomes.map((item) => (
                  <li key={item} className="flex gap-3 text-[15px] leading-6">
                    <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={3.2} />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="text-2xl font-extrabold">Course content</h2>
              {sections.length ? (
                <p className="text-sm text-muted-foreground">
                  {sections.length} {sections.length === 1 ? "section" : "sections"}, {totalLessons} {totalLessons === 1 ? "lesson" : "lessons"}
                </p>
              ) : null}
            </div>
            {sectionsQuery.isLoading ? <Skeleton className="h-48" /> : null}
            {sectionsQuery.isError ? <ErrorState message={sectionsQuery.error.message} onRetry={() => sectionsQuery.refetch()} /> : null}
            {sectionsQuery.isSuccess && !sections.length ? (
              <EmptyState title="No lessons yet" message="The instructor has not published any sections." />
            ) : null}
            <div className="grid gap-4">
              {sections.map((section) => (
                <CurriculumSection key={section.id} section={section} enrollmentId={myEnrollment?.id} />
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-extrabold">About this course</h2>
            <p className="mt-3 max-w-[72ch] text-base leading-8 whitespace-pre-line">{course.description || "The instructor has not written a description yet."}</p>
          </section>

          {course.requirements?.length ? (
            <section>
              <h2 className="text-2xl font-extrabold">Before you start</h2>
              <ul className="mt-3 grid list-disc gap-2 pl-5 text-base leading-7 marker:text-coral">
                {course.requirements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold">Reviews</h2>
              <StarRating rating={course.avgRating} count={course.totalReviews} />
            </div>
            {myEnrollment && isStudent ? (
              <div className="sticker mb-6 p-5 md:p-6">
                {showReviewForm || existingReview ? (
                  <ReviewForm
                    key={existingReview?.id ?? "new"}
                    courseId={course.id}
                    existingReview={existingReview}
                    onCancel={existingReview ? undefined : () => setShowReviewForm(false)}
                    onSuccess={() => {
                      setShowReviewForm(false);
                      ownReviewQuery.refetch();
                      reviewsQuery.refetch();
                      courseQuery.refetch();
                    }}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-base font-extrabold">How is the course going?</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">Your review helps the next learner decide.</p>
                    </div>
                    <Button onClick={() => setShowReviewForm(true)}>Write a review</Button>
                  </div>
                )}
              </div>
            ) : null}

            {reviewsQuery.isError ? <ErrorState message={reviewsQuery.error.message} onRetry={() => reviewsQuery.refetch()} /> : null}
            {reviewsQuery.isSuccess && !reviews.content.length ? <p className="text-muted-foreground">Nobody has reviewed this course yet.</p> : null}
            <ul>
              {reviews.content.map((review) => (
                <li key={review.id} className="dashed-rule flex gap-4 py-5 first:border-t-0 first:pt-0">
                  <UserAvatar name={review.userName} className="size-11 text-sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-extrabold">{review.userName ?? "Learner"}</span>
                      <StarRating rating={review.rating} />
                    </div>
                    {review.content ? <p className="mt-1.5 leading-7 [overflow-wrap:anywhere]">{review.content}</p> : null}
                    {user ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-1 -ml-3"
                        aria-pressed={Boolean(review.likedByMe)}
                        disabled={toggleReviewLike.isPending}
                        onClick={() => toggleReviewLike.mutate(review)}
                      >
                        <ThumbsUp key={String(review.likedByMe)} aria-hidden="true" className={cn(review.likedByMe && "animate-heart fill-gold")} />
                        {review.likedByMe ? "Liked" : "Like"}
                        {review.likeCount ? ` (${review.likeCount})` : ""}
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            <Pager page={reviews} onPageChange={setReviewPage} />
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-stroke bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="wrap flex items-center justify-between gap-4 py-3">
          {myEnrollment ? <p className="min-w-0 truncate font-extrabold">{course.title}</p> : priceTag}
          {mainAction}
        </div>
      </div>
    </MarketplaceLayout>
  );
}

function CurriculumSection({ section, enrollmentId }: { section: Section; enrollmentId?: number }) {
  const lessons = section.lessons ?? [];
  const duration = lessons.reduce((sum, lesson) => sum + (lesson.durationSeconds ?? 0), 0);

  return (
    <details open className="fold sticker">
      <summary className="flex min-h-15 cursor-pointer items-center gap-4 rounded-[inherit] px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <h3 className="text-[1.05rem] leading-snug font-extrabold">{section.title}</h3>
          <p className="text-[13px] text-muted-foreground">
            {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}, {formatDuration(duration)}
          </p>
        </div>
        <ChevronDown aria-hidden="true" className="fold-arrow size-5 shrink-0" strokeWidth={2.6} />
      </summary>
      <ol className="px-5 pb-2">
        {lessons.map((lesson) => {
          const href = enrollmentId ? `/learn/${enrollmentId}/lessons/${lesson.id}` : lesson.preview ? `/lessons/${lesson.id}` : null;
          return (
            <li key={lesson.id} className="dashed-rule flex min-h-12 items-center gap-3 py-2 text-[15px]">
              {href ? <Play aria-hidden="true" className="size-4 shrink-0 fill-gold" /> : <Lock aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
              <span className="min-w-0 flex-1 font-medium">{lesson.title}</span>
              {href ? (
                <Button asChild size="sm" variant="link" className="px-1">
                  <Link href={href} aria-label={`${enrollmentId ? "Open" : "Preview"} ${lesson.title}`}>
                    {enrollmentId ? "Open" : "Preview"}
                  </Link>
                </Button>
              ) : null}
              <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">{formatDuration(lesson.durationSeconds)}</span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
