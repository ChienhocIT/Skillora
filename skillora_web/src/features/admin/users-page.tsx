"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserAvatar } from "@/components/user-avatar";
import { useDebounce } from "@/hooks/use-debounce";
import { adminApi, authApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { AdminUser } from "@/lib/types";

export function AdminUsersPage() {
  const [search, setSearch] = React.useState("");
  const [role, setRole] = React.useState("ALL");
  const [status, setStatus] = React.useState("ALL");
  const [page, setPage] = React.useState(0);
  const query = useDebounce(search.trim(), 300);
  const me = useQuery({ queryKey: queryKeys.me, queryFn: () => authApi.me(), retry: false });
  const users = useQuery({
    queryKey: queryKeys.adminUsers({ search: query, role, status, page }),
    queryFn: () =>
      adminApi.users({
        search: query || undefined,
        role: role === "ALL" ? undefined : role,
        status: status === "ALL" ? undefined : status,
        page,
        size: 20,
      }),
  });

  return (
    <>
      <PageHeader title="Users Management" description="Find an account, check when it was last used, ban it or bring it back." />
      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-[1fr_12rem_12rem]">
          <Field label="Search">
            {(control) => (
              <Input
                {...control}
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
                placeholder="Name or email..."
              />
            )}
          </Field>
          <Field label="Role">
            {(control) => (
              <Select
                value={role}
                onValueChange={(value) => {
                  setRole(value);
                  setPage(0);
                }}
              >
                <SelectTrigger {...control} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Roles</SelectItem>
                  <SelectItem value="STUDENT">Student</SelectItem>
                  <SelectItem value="INSTRUCTOR">Instructor</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Status">
            {(control) => (
              <Select
                value={status}
                onValueChange={(value) => {
                  setStatus(value);
                  setPage(0);
                }}
              >
                <SelectTrigger {...control} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                  <SelectItem value="BANNED">Banned</SelectItem>
                  <SelectItem value="DELETED">Deleted</SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
        </CardContent>
      </Card>

      {users.isLoading ? <PageSkeleton rows={5} /> : null}
      {users.isError ? <ErrorState message={users.error.message} onRetry={() => users.refetch()} /> : null}
      {users.isSuccess && !users.data.content.length ? <EmptyState title="Nobody matches" message="Try another name, role or status." /> : null}
      {users.data?.content.length ? (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Last sign-in</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.data.content.map((user) => (
                  <UserRow key={user.id} user={user} isMe={user.id === me.data?.id} />
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
      {users.data ? <Pager page={users.data} onPageChange={setPage} /> : null}
    </>
  );
}

function UserRow({ user, isMe }: { user: AdminUser; isMe: boolean }) {
  const queryClient = useQueryClient();
  const active = user.status === "ACTIVE";
  const setStatus = useMutation({
    mutationFn: (status: string) => adminApi.updateUserStatus(user.id, status),
    onSuccess: () => {
      toast.success(active ? `${user.fullName} is banned` : `${user.fullName} can sign in again`);
      queryClient.invalidateQueries({ queryKey: queryKeys.adminUsersRoot });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminDashboard });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogsRoot });
    },
    onError: (error) => toast.error((error as Error).message),
  });

  return (
    <TableRow>
      <TableCell>
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar name={user.fullName} src={user.avatarUrl} className="size-10 text-xs max-md:hidden" />
          <div className="min-w-0">
            <p className="text-[15px] font-extrabold">{user.fullName}</p>
            <p className="text-[13px] text-muted-foreground [overflow-wrap:anywhere]">{user.email}</p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1.5 max-md:justify-end">
          {(user.roles ?? user.roleNames ?? []).map((role) => (
            <Badge key={role} variant="lilac">
              {role}
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell>{formatDate(user.createdAt)}</TableCell>
      <TableCell>{user.lastLoginAt ? formatDate(user.lastLoginAt) : "Never"}</TableCell>
      <TableCell>
        <StatusBadge status={user.status} />
      </TableCell>
      <TableCell className="text-right">
        {/* A deleted account stays deleted, and the backend refuses a change to your own status. */}
        {isMe ? <span className="text-[13px] text-muted-foreground">This is you</span> : null}
        {!isMe && user.status !== "DELETED" ? (
          <ConfirmActionDialog
            title={active ? "Ban this account?" : "Activate this account?"}
            description={active ? `${user.fullName} can no longer sign in.` : `${user.fullName} can sign in again.`}
            confirmLabel={active ? "Ban" : "Activate"}
            variant={active ? "destructive" : "default"}
            onConfirm={() => setStatus.mutate(active ? "BANNED" : "ACTIVE")}
            trigger={
              <Button size="sm" variant={active ? "destructive" : "outline"} disabled={setStatus.isPending}>
                {active ? "Ban" : "Activate"}
              </Button>
            }
          />
        ) : null}
      </TableCell>
    </TableRow>
  );
}
