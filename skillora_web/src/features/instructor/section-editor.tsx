"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { Field } from "@/components/field";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LessonRow, lessonKinds, type LessonKind } from "@/features/instructor/lesson-editor";
import { instructorApi } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import type { Section } from "@/lib/types";

/** The place after the last item. The backend refuses two items in the same place. */
const nextOrder = (items: Array<{ orderIndex?: number; position?: number }>) =>
  Math.max(-1, ...items.map((item) => item.orderIndex ?? item.position ?? 0)) + 1;

export function SectionEditor({ section, onChanged }: { section: Section; onChanged: () => void }) {
  const [title, setTitle] = React.useState(section.title);
  const [order, setOrder] = React.useState(String(section.orderIndex ?? section.position ?? 0));
  const [published, setPublished] = React.useState(section.published ?? true);
  const lessons = section.lessons ?? [];

  const save = useMutation<unknown, Error>({
    mutationFn: () =>
      instructorApi.updateSection(section.id, {
        title: title.trim(),
        description: section.description,
        orderIndex: Number(order),
        published,
      }),
    onSuccess: () => {
      toast.success("Section updated");
      onChanged();
    },
    onError: (error) => toast.error(error.message),
  });
  const remove = useMutation<unknown, Error>({
    mutationFn: () => instructorApi.deleteSection(section.id),
    onSuccess: () => {
      toast.success("Section deleted");
      onChanged();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <section aria-label={section.title} className="sticker grid grid-cols-1 gap-5 p-4 sm:p-6">
      <div className="flex items-end gap-3">
        <Field label="Section title" className="min-w-40 flex-1">
          {(control) => <Input {...control} value={title} onChange={(event) => setTitle(event.target.value)} />}
        </Field>
        <Field label="Position" className="w-24">
          {(control) => <Input {...control} type="number" min="0" value={order} onChange={(event) => setOrder(event.target.value)} />}
        </Field>
      </div>
      <div className="-mt-1 flex flex-wrap items-center gap-2">
        <label className="mr-auto flex min-h-11 cursor-pointer items-center gap-2.5 px-1 text-sm font-medium">
          <Checkbox checked={published} onCheckedChange={(checked) => setPublished(Boolean(checked))} /> Show to learners
        </label>
        <div className="ml-auto flex gap-1">
          <Button variant="outline" disabled={!title.trim() || save.isPending} onClick={() => save.mutate()}>
            Save
          </Button>
          <ConfirmActionDialog
            title="Delete this section?"
            description={`"${section.title}" and its ${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"} are removed. You cannot undo this.`}
            confirmLabel="Delete"
            variant="destructive"
            onConfirm={() => remove.mutate()}
            trigger={
              <Button variant="ghost" disabled={remove.isPending}>
                Delete
              </Button>
            }
          />
        </div>
      </div>
      {lessons.length ? (
        <div className="grid grid-cols-1 gap-3">
          {lessons.map((lesson) => (
            <LessonRow key={lesson.id} lesson={lesson} onChanged={onChanged} />
          ))}
        </div>
      ) : null}
      <LessonCreator key={lessons.length} sectionId={section.id} orderIndex={nextOrder(lessons)} onChanged={onChanged} />
    </section>
  );
}

function LessonCreator({ sectionId, orderIndex, onChanged }: { sectionId: number; orderIndex: number; onChanged: () => void }) {
  const [title, setTitle] = React.useState("");
  const [kind, setKind] = React.useState<LessonKind>("VIDEO");
  const create = useMutation<unknown, Error>({
    mutationFn: () =>
      instructorApi.createLesson(sectionId, { title: title.trim(), type: kind, durationSeconds: 0, orderIndex, preview: false, published: true }),
    onSuccess: () => {
      toast.success("Lesson added");
      onChanged();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <form
      className="dashed-rule flex flex-wrap items-end gap-3 pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (title.trim()) create.mutate();
      }}
    >
      <Field label="New lesson" className="min-w-52 flex-1">
        {(control) => <Input {...control} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Lesson title" />}
      </Field>
      <Field label="Type" className="w-36">
        {(control) => (
          <Select value={kind} onValueChange={(value) => setKind(value as LessonKind)}>
            <SelectTrigger {...control} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {lessonKinds.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <Button type="submit" disabled={!title.trim() || create.isPending}>
        <Plus aria-hidden="true" /> Add lesson
      </Button>
    </form>
  );
}

export function SectionCreator({ courseId, sections, onChanged }: { courseId: number; sections: Section[]; onChanged: () => void }) {
  const [title, setTitle] = React.useState("");
  const create = useMutation<unknown, Error>({
    mutationFn: () => instructorApi.createSection(courseId, { title: title.trim(), orderIndex: nextOrder(sections), published: true }),
    onSuccess: () => {
      setTitle("");
      toast.success("Section added");
      onChanged();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <form
      className="flex flex-wrap items-end gap-3 rounded-(--radius-card) border-2 border-dashed border-stroke p-4 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (title.trim()) create.mutate();
      }}
    >
      <Field label="New section" className="min-w-52 flex-1">
        {(control) => <Input {...control} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Chapter 1: Getting set up" />}
      </Field>
      <Button type="submit" disabled={!title.trim() || create.isPending}>
        <Plus aria-hidden="true" /> Add section
      </Button>
    </form>
  );
}

export function ReadOnlySection({ section }: { section: Section }) {
  return (
    <section className="sticker p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-extrabold">{section.title}</h3>
        <StatusBadge status={section.published ? "PUBLISHED" : "DRAFT"} />
      </div>
      <ul className="mt-3">
        {section.lessons?.map((lesson) => (
          <li key={lesson.id} className="dashed-rule flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{lesson.title}</p>
              <p className="text-[13px] text-muted-foreground">
                {formatDuration(lesson.durationSeconds)}
                {lesson.preview ? ", free preview" : ""}
              </p>
            </div>
            <StatusBadge status={lesson.published ? "PUBLISHED" : "DRAFT"} />
          </li>
        ))}
      </ul>
      {!section.lessons?.length ? <p className="text-muted-foreground">No lessons in this section.</p> : null}
    </section>
  );
}
