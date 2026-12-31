"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { instructorApi } from "@/lib/api";
import { externalUrl } from "@/lib/safe-url";
import type { LessonResource } from "@/lib/types";

const resourceTypes = ["PDF", "ZIP", "LINK", "CODE", "IMAGE", "OTHER"];

export function LessonResources({ lessonId, resources, onChanged }: { lessonId: number; resources: LessonResource[]; onChanged: () => void }) {
  const sorted = [...resources].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  const nextOrder = (sorted.at(-1)?.orderIndex ?? -1) + 1;

  return (
    <div className="grid grid-cols-1 gap-4 rounded-2xl border-[1.7px] border-dashed bg-muted/40 p-4 sm:p-5">
      <h4 className="text-base font-extrabold">Files and links for learners</h4>
      {sorted.map((resource) => (
        <ResourceForm key={resource.id} lessonId={lessonId} resource={resource} orderIndex={resource.orderIndex ?? 0} onChanged={onChanged} />
      ))}
      {/* A new key after each addition gives an empty form. */}
      <ResourceForm key={`new-${sorted.length}`} lessonId={lessonId} orderIndex={nextOrder} onChanged={onChanged} />
    </div>
  );
}

function ResourceForm({
  lessonId,
  resource,
  orderIndex,
  onChanged,
}: {
  lessonId: number;
  resource?: LessonResource;
  orderIndex: number;
  onChanged: () => void;
}) {
  const [name, setName] = React.useState(resource?.name ?? "");
  const [fileUrl, setFileUrl] = React.useState(resource?.fileUrl ?? "");
  const [resourceType, setResourceType] = React.useState<string>(resource?.resourceType ?? "PDF");
  const [order, setOrder] = React.useState(String(orderIndex));

  const save = useMutation<unknown, Error>({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        fileUrl: fileUrl.trim(),
        resourceType,
        sizeBytes: resource?.sizeBytes ?? 0,
        orderIndex: Number(order || 0),
      };
      return resource ? instructorApi.updateResource(resource.id, body) : instructorApi.createResource(lessonId, body);
    },
    onSuccess: () => {
      toast.success(resource ? "Resource updated" : "Resource added");
      onChanged();
    },
    onError: (error) => toast.error(error.message),
  });
  const remove = useMutation({
    mutationFn: () => instructorApi.deleteResource(resource!.id),
    onSuccess: () => {
      toast.success("Resource deleted");
      onChanged();
    },
    onError: (error) => toast.error((error as Error).message),
  });
  const badLink = Boolean(fileUrl.trim()) && !externalUrl(fileUrl.trim());

  return (
    <div className="dashed-rule flex flex-wrap items-start gap-3 pt-4">
      <Field label="Name" className="min-w-44 flex-1">
        {(control) => <Input {...control} value={name} onChange={(event) => setName(event.target.value)} />}
      </Field>
      <Field label="Link" error={badLink ? "Start with https://" : undefined} className="min-w-52 flex-[1.4]">
        {(control) => <Input {...control} type="url" value={fileUrl} onChange={(event) => setFileUrl(event.target.value)} placeholder="https://..." />}
      </Field>
      <Field label="Type" className="w-28">
        {(control) => (
          <Select value={resourceType} onValueChange={setResourceType}>
            <SelectTrigger {...control} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {resourceTypes.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <Field label="Order" className="w-20">
        {(control) => <Input {...control} type="number" min="0" value={order} onChange={(event) => setOrder(event.target.value)} />}
      </Field>
      <div className="flex gap-2 self-end">
        <Button
          variant={resource ? "outline" : "default"}
          aria-label={resource ? `Save ${resource.name}` : "Add resource"}
          disabled={!name.trim() || !fileUrl.trim() || badLink || save.isPending}
          onClick={() => save.mutate()}
        >
          {resource ? "Save" : "Add"}
        </Button>
        {resource ? (
          <ConfirmActionDialog
            title="Delete this file?"
            description={`Learners can no longer open "${resource.name}".`}
            confirmLabel="Delete"
            variant="destructive"
            onConfirm={() => remove.mutate()}
            trigger={
              <Button variant="ghost" aria-label={`Delete ${resource.name}`} disabled={remove.isPending}>
                Delete
              </Button>
            }
          />
        ) : null}
      </div>
    </div>
  );
}
