"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { CourseThumbnail } from "@/components/course-thumbnail";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { courseApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { externalUrl } from "@/lib/safe-url";
import type { Course, CourseLevel } from "@/lib/types";

const splitLines = (value: string) =>
  value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);

/** Course details, for a new draft and for editing one. */
export function CourseForm({
  course,
  submitLabel,
  pending,
  onSubmit,
}: {
  course?: Course;
  submitLabel: string;
  pending: boolean;
  onSubmit: (body: Record<string, unknown>) => void;
}) {
  const [form, setForm] = React.useState({
    title: course?.title ?? "",
    subtitle: course?.subtitle ?? "",
    description: course?.description ?? "",
    level: course?.level ?? "BEGINNER",
    price: String(course?.price ?? 0),
    thumbnailUrl: course?.thumbnailUrl ?? "",
    requirements: (course?.requirements ?? []).join("\n"),
    outcomes: (course?.outcomes ?? []).join("\n"),
  });
  const [categoryIds, setCategoryIds] = React.useState(() => (course?.categories ?? []).map((category) => category.id));
  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value })),
  });
  // A draft can start without a description. A course that exists needs one before review.
  const valid = Boolean(form.title.trim() && (!course || form.description.trim()));

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid || pending) return;
        onSubmit({
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          description: form.description.trim(),
          level: form.level,
          price: Number(form.price),
          currency: course?.currency ?? "VND",
          thumbnailUrl: form.thumbnailUrl.trim() || undefined,
          categoryIds,
          requirements: splitLines(form.requirements),
          outcomes: splitLines(form.outcomes),
        });
      }}
    >
      <Field label="Title">
        {(control) => <Input {...control} {...bind("title")} placeholder="Build a full-stack app with Next.js" required />}
      </Field>
      <Field label="Subtitle" hint="One line that says what learners can do at the end.">
        {(control) => <Input {...control} {...bind("subtitle")} />}
      </Field>
      <Field label="Description">
        {(control) => (
          <Textarea {...control} {...bind("description")} rows={6} placeholder="Who is this for, what will they build, and how is it taught?" />
        )}
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Level">
          {(control) => (
            <Select value={form.level} onValueChange={(level) => setForm((current) => ({ ...current, level: level as CourseLevel }))}>
              <SelectTrigger {...control} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BEGINNER">Beginner</SelectItem>
                <SelectItem value="INTERMEDIATE">Intermediate</SelectItem>
                <SelectItem value="ADVANCED">Advanced</SelectItem>
                <SelectItem value="ALL_LEVELS">All levels</SelectItem>
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field label="Price (VND)" hint="0 makes the course free.">
          {(control) => <Input {...control} {...bind("price")} type="number" min="0" />}
        </Field>
      </div>

      <div className="grid items-start gap-6 sm:grid-cols-[minmax(0,1fr)_220px]">
        <Field label="Cover image link" hint="Leave it empty to use a Skillora cover drawn from the title.">
          {(control) => <Input {...control} {...bind("thumbnailUrl")} type="url" placeholder="https://example.com/cover.jpg" />}
        </Field>
        <div className="relative aspect-2/1 overflow-hidden rounded-2xl border-2 border-stroke">
          <CourseThumbnail src={externalUrl(form.thumbnailUrl)} title={form.title || "Course"} sizes="220px" />
        </div>
      </div>

      <CategoryPicker selectedIds={categoryIds} onChange={setCategoryIds} />

      <div className="grid gap-6 md:grid-cols-2">
        <Field label="What learners need first (one per line)">
          {(control) => <Textarea {...control} {...bind("requirements")} rows={5} placeholder={"Basic JavaScript\nA computer with Node.js"} />}
        </Field>
        <Field label="What learners will achieve (one per line)">
          {(control) => <Textarea {...control} {...bind("outcomes")} rows={5} placeholder={"Build and deploy a web app\nDesign a database"} />}
        </Field>
      </div>

      <Button type="submit" size="lg" className="w-full sm:w-fit" disabled={!valid || pending}>
        {submitLabel}
      </Button>
    </form>
  );
}

function CategoryPicker({ selectedIds, onChange }: { selectedIds: number[]; onChange: (ids: number[]) => void }) {
  const categories = useQuery({ queryKey: queryKeys.categories, queryFn: () => courseApi.categories() });

  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-extrabold">Categories</legend>
      {categories.isLoading ? <Skeleton className="h-11" /> : null}
      {categories.isError ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p>{categories.error.message}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => categories.refetch()}>
            Retry
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2.5">
        {categories.data?.map((category) => (
          <label
            key={category.id}
            className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border-[1.7px] border-stroke bg-card px-4 text-[13px] font-extrabold transition-colors has-data-[state=checked]:bg-gold has-data-[state=checked]:text-coal"
          >
            <Checkbox
              checked={selectedIds.includes(category.id)}
              onCheckedChange={(checked) =>
                onChange(checked ? [...selectedIds, category.id] : selectedIds.filter((id) => id !== category.id))
              }
            />
            {category.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
