"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { Button } from "@/components/ui/button";
import { emptyPage, notificationApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { externalUrl, internalPath } from "@/lib/safe-url";
import type { NotificationItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = React.useState(0);
  const [unreadOnly, setUnreadOnly] = React.useState(false);

  const notifications = useQuery({
    queryKey: queryKeys.notifications({ page, size: 20, unreadOnly }),
    queryFn: () => notificationApi.list({ page, size: 20, unreadOnly }),
  });

  React.useEffect(() => {
    const source = new EventSource(notificationApi.streamUrl());
    const onNotification = () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notificationsRoot });
    };
    source.addEventListener("notification", onNotification);
    return () => {
      source.removeEventListener("notification", onNotification);
      source.close();
    };
  }, [queryClient]);

  const markRead = useMutation({
    mutationFn: (id: number) => notificationApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notificationsRoot });
      toast.success("Notification marked as read");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const markAllRead = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notificationsRoot });
      toast.success("All notifications marked as read");
    },
    onError: (error) => toast.error((error as Error).message),
  });

  const pageData = notifications.data ?? emptyPage<NotificationItem>();
  const list = pageData.content;
  const hasUnread = list.some((item) => !item.read);

  return (
    <AppShell>
      <PageHeader
        title="Notifications"
        description="News about your courses, orders and submissions."
        actions={
          <>
            <Button
              variant={unreadOnly ? "default" : "outline"}
              aria-pressed={unreadOnly}
              onClick={() => {
                setUnreadOnly((value) => !value);
                setPage(0);
              }}
            >
              Unread only
            </Button>
            {hasUnread ? (
              <Button variant="outline" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
                <CheckCheck aria-hidden="true" /> Mark all read
              </Button>
            ) : null}
          </>
        }
      />

      {notifications.isLoading ? <PageSkeleton rows={5} /> : null}
      {notifications.isError ? <ErrorState message={notifications.error.message} onRetry={() => notifications.refetch()} /> : null}
      {notifications.isSuccess && list.length === 0 ? (
        <EmptyState
          who="bulb"
          mood="sleeping"
          title="All caught up"
          message={unreadOnly ? "You have read everything." : "When something happens in your courses, you will see it here."}
        />
      ) : null}

      {list.length > 0 ? (
        <div>
          <ul className="grid gap-4">
            {list.map((item) => {
              const link = internalPath(item.linkUrl) ?? externalUrl(item.linkUrl);
              return (
                <li key={item.id} className={cn("sticker flex items-start gap-4 p-4 sm:px-5", item.read && "shadow-none")}>
                  <span className={cn("coin size-10", item.read ? "bg-muted" : "-rotate-6 bg-gold text-coal")}>
                    <Bell aria-hidden="true" className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base leading-snug font-extrabold">
                      {item.title ?? "Update"}
                      {!item.read ? <span className="sr-only"> (unread)</span> : null}
                    </p>
                    <p className="mt-1 text-[15px] leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">{item.content ?? item.message}</p>
                    <p className="mt-1.5 text-[13px] text-muted-foreground">
                      <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                    </p>
                    {link ? (
                      <Button asChild variant="link" size="sm" className="px-0">
                        <a href={link}>Open</a>
                      </Button>
                    ) : null}
                  </div>
                  {!item.read ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Mark "${item.title ?? "Update"}" as read`}
                      onClick={() => markRead.mutate(item.id)}
                      disabled={markRead.isPending}
                    >
                      <Check aria-hidden="true" strokeWidth={3} />
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <Pager page={pageData} onPageChange={setPage} />
        </div>
      ) : null}
    </AppShell>
  );
}
