"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebounce } from "@/hooks/use-debounce";
import { adminApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { AuditLog } from "@/lib/types";

const noFilters = { entityType: "", action: "", actorId: "", from: "", to: "" };

export function AuditLogsPage() {
  const [form, setForm] = React.useState(noFilters);
  const [page, setPage] = React.useState(0);
  const settled = useDebounce(form, 300);
  const filters = {
    entityType: settled.entityType.trim() || undefined,
    action: settled.action.trim() || undefined,
    actorId: settled.actorId ? Number(settled.actorId) : undefined,
    from: settled.from || undefined,
    to: settled.to || undefined,
    page,
    size: 20,
  };
  const logs = useQuery({ queryKey: queryKeys.auditLogs(filters), queryFn: () => adminApi.auditLogs(filters) });
  const change = (next: typeof noFilters) => {
    setForm(next);
    setPage(0);
  };
  const bind = (key: keyof typeof noFilters) => ({
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => change({ ...form, [key]: event.target.value }),
  });

  return (
    <>
      <PageHeader title="Audit Logs" description="Who changed what, and when." />
      <Card>
        <CardContent className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_7rem_1fr_1fr_auto]">
          <Field label="Item type">{(control) => <Input {...control} {...bind("entityType")} placeholder="COURSE" />}</Field>
          <Field label="Action">{(control) => <Input {...control} {...bind("action")} placeholder="APPROVE_COURSE" />}</Field>
          <Field label="User ID">{(control) => <Input {...control} {...bind("actorId")} type="number" min="1" />}</Field>
          <Field label="From">{(control) => <Input {...control} {...bind("from")} type="datetime-local" />}</Field>
          <Field label="To">{(control) => <Input {...control} {...bind("to")} type="datetime-local" />}</Field>
          <Button variant="outline" onClick={() => change(noFilters)}>
            Reset
          </Button>
        </CardContent>
      </Card>

      {logs.isLoading ? <PageSkeleton rows={5} /> : null}
      {logs.isError ? <ErrorState message={logs.error.message} onRetry={() => logs.refetch()} /> : null}
      {logs.isSuccess && !logs.data.content.length ? <EmptyState title="Nothing recorded" message="No admin action matches these filters." /> : null}
      {logs.data?.content.length ? (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>By</TableHead>
                  <TableHead>IP address</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.data.content.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-extrabold">{log.action}</TableCell>
                    <TableCell>
                      {log.entityType} #{log.entityId}
                    </TableCell>
                    <TableCell className="[overflow-wrap:anywhere]">{log.actorEmail ?? (log.actorId ? `User ${log.actorId}` : "System")}</TableCell>
                    <TableCell className="tabular-nums">{log.ipAddress ?? "Unknown"}</TableCell>
                    <TableCell>{formatDate(log.createdAt)}</TableCell>
                    <TableCell className="text-right">{log.oldValues || log.newValues ? <ChangeDialog log={log} /> : null}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
      {logs.data ? <Pager page={logs.data} onPageChange={setPage} /> : null}
    </>
  );
}

function pretty(json: string) {
  try {
    return JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    return json;
  }
}

function ChangeDialog({ log }: { log: AuditLog }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Details
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{log.action}</DialogTitle>
          <DialogDescription>
            {log.entityType} #{log.entityId}, {formatDate(log.createdAt)}
          </DialogDescription>
        </DialogHeader>
        {[
          ["Before", log.oldValues],
          ["After", log.newValues],
        ].map(([label, value]) =>
          value ? (
            <div key={label}>
              <h3 className="mb-2 text-sm font-extrabold">{label}</h3>
              <pre className="rounded-xl bg-muted p-4 text-[13px] leading-6 break-all whitespace-pre-wrap">{pretty(value)}</pre>
            </div>
          ) : null,
        )}
      </DialogContent>
    </Dialog>
  );
}
