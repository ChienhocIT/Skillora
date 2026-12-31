"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { adminApi, courseApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { Category } from "@/lib/types";

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = React.useState<Category | "new" | null>(null);
  const categories = useQuery({ queryKey: queryKeys.categories, queryFn: () => courseApi.categories() });
  const remove = useMutation({
    mutationFn: (id: number) => adminApi.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      toast.success("Category deleted");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  return (
    <>
      <PageHeader
        title="Categories"
        description="Learners use these to filter the catalog."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" /> Add Category
          </Button>
        }
      />
      {categories.isLoading ? <PageSkeleton rows={5} /> : null}
      {categories.isError ? <ErrorState message={categories.error.message} onRetry={() => categories.refetch()} /> : null}
      {categories.isSuccess && !categories.data.length ? (
        <EmptyState who="pencil" mood="happy" title="No categories yet" message="Add the first one so learners can filter courses." />
      ) : null}
      {categories.data?.length ? (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.data.map((category) => (
                  <TableRow key={category.id}>
                    <TableCell className="text-[15px] font-extrabold">{category.name}</TableCell>
                    <TableCell className="text-muted-foreground">{category.description ?? "None"}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <Button size="sm" variant="outline" aria-label={`Edit ${category.name}`} onClick={() => setEditing(category)}>
                          Edit
                        </Button>
                        <ConfirmActionDialog
                          title={`Delete ${category.name}?`}
                          description="Courses stay online but leave this category. You cannot undo this."
                          confirmLabel="Delete"
                          variant="destructive"
                          onConfirm={() => remove.mutate(category.id)}
                          trigger={
                            <Button size="sm" variant="ghost" aria-label={`Delete ${category.name}`} disabled={remove.isPending}>
                              Delete
                            </Button>
                          }
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing ? <CategoryForm category={editing === "new" ? undefined : editing} onSaved={() => setEditing(null)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CategoryForm({ category, onSaved }: { category?: Category; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = React.useState(category?.name ?? "");
  const [description, setDescription] = React.useState(category?.description ?? "");
  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), description: description.trim() || undefined };
      return category ? adminApi.updateCategory(category.id, body) : adminApi.createCategory(body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      toast.success(category ? "Category saved" : "Category added");
      onSaved();
    },
    onError: (error) => toast.error((error as Error).message),
  });

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <DialogHeader>
        <DialogTitle>{category ? `Edit ${category.name}` : "New category"}</DialogTitle>
        <DialogDescription>Keep the name short. It shows on filter buttons.</DialogDescription>
      </DialogHeader>
      <Field label="Name">
        {(control) => <Input {...control} value={name} onChange={(event) => setName(event.target.value)} placeholder="Web Development" required />}
      </Field>
      <Field label="Description">
        {(control) => <Textarea {...control} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />}
      </Field>
      <DialogFooter>
        <Button type="submit" disabled={!name.trim() || save.isPending}>
          {category ? "Save changes" : "Add"}
        </Button>
      </DialogFooter>
    </form>
  );
}
