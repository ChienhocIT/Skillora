"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminApi } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { Coupon } from "@/lib/types";

export function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = React.useState(0);
  const [editing, setEditing] = React.useState<Coupon | "new" | null>(null);
  const coupons = useQuery({
    queryKey: ["admin-coupons", page],
    queryFn: () => adminApi.coupons({ page, size: 20 }),
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
    queryClient.invalidateQueries({ queryKey: queryKeys.auditLogsRoot });
  };
  const deactivate = useMutation({
    mutationFn: (id: number) => adminApi.deactivateCoupon(id),
    onSuccess: () => {
      toast.success("Coupon turned off");
      refresh();
    },
    onError: (error) => toast.error((error as Error).message),
  });

  return (
    <>
      <PageHeader
        title="Promo Coupons"
        description="Discount codes learners type in the cart."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" /> Add coupon
          </Button>
        }
      />
      {coupons.isLoading ? <PageSkeleton rows={4} /> : null}
      {coupons.isError ? <ErrorState message={coupons.error.message} onRetry={() => coupons.refetch()} /> : null}
      {coupons.isSuccess && !coupons.data.content.length ? (
        <EmptyState who="pencil" mood="happy" title="No coupons yet" message="Create a code to give learners a discount." />
      ) : null}
      {coupons.data?.content.length ? (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Discount</TableHead>
                  <TableHead>Used</TableHead>
                  <TableHead>Smallest order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {coupons.data.content.map((coupon) => (
                  <TableRow key={coupon.id}>
                    <TableCell>
                      <div>
                        <Badge className="border-dashed text-[13px] tracking-wide">{coupon.code}</Badge>
                        {coupon.name ? <p className="mt-1.5 text-[13px] text-muted-foreground">{coupon.name}</p> : null}
                      </div>
                    </TableCell>
                    <TableCell className="font-extrabold">
                      {coupon.discountType === "PERCENT" ? `${Number(coupon.discountValue)}%` : formatMoney(coupon.discountValue, "VND")}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="tabular-nums">
                          {coupon.usedCount ?? 0} of {coupon.maxUses ?? "any number"}
                        </p>
                        {coupon.maxUsesPerUser ? <p className="text-[13px] text-muted-foreground">{coupon.maxUsesPerUser} per learner</p> : null}
                      </div>
                    </TableCell>
                    <TableCell>{Number(coupon.minOrderAmount) ? formatMoney(coupon.minOrderAmount, "VND") : "Any"}</TableCell>
                    <TableCell>
                      <div>
                        <Badge variant={coupon.active === false ? "secondary" : "mint"}>{coupon.active === false ? "Off" : "Active"}</Badge>
                        {coupon.expiresAt ? <p className="mt-1.5 text-[13px] text-muted-foreground">Ends {formatDate(coupon.expiresAt)}</p> : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <Button size="sm" variant="outline" aria-label={`Edit ${coupon.code}`} onClick={() => setEditing(coupon)}>
                          Edit
                        </Button>
                        {coupon.active !== false ? (
                          <ConfirmActionDialog
                            title={`Turn off ${coupon.code}?`}
                            description="Learners can no longer use this code. Paid orders keep their discount."
                            confirmLabel="Turn off"
                            variant="destructive"
                            onConfirm={() => deactivate.mutate(coupon.id)}
                            trigger={
                              <Button size="sm" variant="ghost" aria-label={`Turn off ${coupon.code}`} disabled={deactivate.isPending}>
                                Turn off
                              </Button>
                            }
                          />
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
      {coupons.data ? <Pager page={coupons.data} onPageChange={setPage} /> : null}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing ? (
            <CouponForm
              coupon={editing === "new" ? undefined : editing}
              onSaved={() => {
                setEditing(null);
                refresh();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CouponForm({ coupon, onSaved }: { coupon?: Coupon; onSaved: () => void }) {
  const [form, setForm] = React.useState({
    code: coupon?.code ?? "",
    name: coupon?.name ?? "",
    discountType: coupon?.discountType ?? "PERCENT",
    discountValue: String(coupon?.discountValue ?? 10),
    maxUses: String(coupon ? (coupon.maxUses ?? "") : 100),
    maxUsesPerUser: String(coupon?.maxUsesPerUser ?? ""),
    minOrderAmount: String(coupon?.minOrderAmount ?? 0),
  });
  const bind = (key: Exclude<keyof typeof form, "discountType">) => ({
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        minOrderAmount: Number(form.minOrderAmount),
      };
      return coupon
        ? // 0 tells the API to remove the limit.
          adminApi.updateCoupon(coupon.id, { ...body, maxUsesPerUser: Number(form.maxUsesPerUser) })
        : adminApi.createCoupon({
            ...body,
            code: form.code.trim().toUpperCase(),
            maxUsesPerUser: form.maxUsesPerUser ? Number(form.maxUsesPerUser) : null,
          });
    },
    onSuccess: () => {
      toast.success(coupon ? "Coupon saved" : "Coupon created");
      onSaved();
    },
    onError: (error) => toast.error((error as Error).message),
  });
  // The API reads an empty total limit as "leave it as it is", so an existing limit can only be raised.
  const hadLimit = coupon?.maxUses != null;

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <DialogHeader>
        <DialogTitle>{coupon ? `Edit ${coupon.code}` : "New coupon"}</DialogTitle>
        <DialogDescription>{coupon ? "Changes count for new orders only." : "Learners type this code in the cart."}</DialogDescription>
      </DialogHeader>
      {!coupon ? (
        <Field label="Code">
          {(control) => <Input {...control} {...bind("code")} required maxLength={50} placeholder="SUMMER20" className="uppercase" />}
        </Field>
      ) : null}
      <Field label="Name">{(control) => <Input {...control} {...bind("name")} required maxLength={255} placeholder="Summer discount" />}</Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Discount type">
          {(control) => (
            <Select value={form.discountType} onValueChange={(discountType) => setForm((current) => ({ ...current, discountType }))}>
              <SelectTrigger {...control} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PERCENT">Percent</SelectItem>
                <SelectItem value="FIXED">Fixed amount</SelectItem>
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field label={form.discountType === "PERCENT" ? "Percent off" : "Amount off (VND)"}>
          {(control) => (
            <Input {...control} {...bind("discountValue")} type="number" min="0.01" step="any" max={form.discountType === "PERCENT" ? 100 : undefined} required />
          )}
        </Field>
        <Field label="Uses in total">
          {(control) => <Input {...control} {...bind("maxUses")} type="number" min="1" required={hadLimit} placeholder="No limit" />}
        </Field>
        <Field label="Uses per learner">
          {(control) => <Input {...control} {...bind("maxUsesPerUser")} type="number" min="1" placeholder="No limit" />}
        </Field>
      </div>
      <Field label="Smallest order (VND)">
        {(control) => <Input {...control} {...bind("minOrderAmount")} type="number" min="0" required />}
      </Field>
      <DialogFooter>
        <Button type="submit" disabled={save.isPending}>
          {coupon ? "Save changes" : "Create coupon"}
        </Button>
      </DialogFooter>
    </form>
  );
}
