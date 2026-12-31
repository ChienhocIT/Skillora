"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewApi } from "@/lib/api";
import type { Review } from "@/lib/types";
import { cn } from "@/lib/utils";

type ReviewFormProps = {
  courseId: number;
  existingReview?: Review | null;
  onSuccess?: () => void;
  onCancel?: () => void;
};

export function ReviewForm({
  courseId,
  existingReview,
  onSuccess,
  onCancel,
}: ReviewFormProps) {
  const queryClient = useQueryClient();
  const [rating, setRating] = React.useState(existingReview?.rating ?? 5);
  const [hoverRating, setHoverRating] = React.useState<number | null>(null);
  const [content, setContent] = React.useState(existingReview?.content ?? "");

  const settle = (message: string) => () => {
    toast.success(message);
    queryClient.invalidateQueries({ queryKey: ["reviews", courseId] });
    onSuccess?.();
  };
  const save = useMutation<unknown, Error>({
    mutationFn: () => {
      const body = { rating, content: content.trim() || undefined };
      return existingReview ? reviewApi.update(existingReview.id, body) : reviewApi.create({ courseId, ...body });
    },
    onSuccess: settle(existingReview ? "Review updated successfully" : "Review submitted successfully"),
    onError: (error) => toast.error(error.message),
  });
  const remove = useMutation({
    mutationFn: (id: number) => reviewApi.remove(id),
    onSuccess: settle("Review deleted"),
    onError: (error) => toast.error(error.message),
  });
  const isPending = save.isPending || remove.isPending;

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <fieldset disabled={isPending} onMouseLeave={() => setHoverRating(null)}>
        <legend className="mb-1.5 text-sm font-extrabold">Rating</legend>
        <div className="flex">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} onMouseEnter={() => setHoverRating(value)} className="cursor-pointer rounded-lg p-1.5 has-focus-visible:outline-3 has-focus-visible:outline-ring">
              <input
                type="radio"
                name="rating"
                className="sr-only"
                aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                checked={rating === value}
                onChange={() => setRating(value)}
              />
              <Star
                key={`${value}-${value === rating}`}
                aria-hidden="true"
                strokeWidth={2}
                className={cn("size-8", value <= (hoverRating ?? rating) && "fill-gold", value === rating && "animate-heart")}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-2">
        <Label htmlFor="review-content">Written feedback (optional)</Label>
        <Textarea
          id="review-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="What worked for you? What would you change?"
          rows={4}
          disabled={isPending}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button type="submit" disabled={isPending}>
            {existingReview ? "Save Review" : "Submit Review"}
          </Button>
          {onCancel ? (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
              Cancel
            </Button>
          ) : null}
        </div>

        {existingReview ? (
          <ConfirmActionDialog
            title="Delete your review?"
            description="Your stars and text are removed from the course. This cannot be undone."
            confirmLabel="Delete Review"
            variant="destructive"
            onConfirm={() => remove.mutate(existingReview.id)}
            disabled={remove.isPending}
            trigger={
              <Button type="button" variant="ghost" size="icon" aria-label="Delete your review">
                <Trash2 aria-hidden="true" />
              </Button>
            }
          />
        ) : null}
      </div>
    </form>
  );
}
