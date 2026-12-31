"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { MarketplaceLayout } from "@/components/marketplace-layout";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { commerceApi, emptyPage } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { Order } from "@/lib/types";

export function OrdersPage() {
  const [page, setPage] = React.useState(0);
  const filters = { page, size: 20 };
  const orders = useQuery({
    queryKey: queryKeys.orders("me", filters),
    queryFn: () => commerceApi.getOrders(filters),
  });
  const data = orders.data ?? emptyPage<Order>();

  return (
    <MarketplaceLayout>
      <PageHeader title="Your orders" description="Finish a payment, see what you bought, or ask for a refund." />
      {orders.isLoading ? <PageSkeleton rows={5} /> : null}
      {orders.isError ? <ErrorState message={orders.error.message} onRetry={() => orders.refetch()} /> : null}
      {orders.isSuccess && data.content.length === 0 ? (
        <EmptyState
          title="No orders yet"
          message="Every course you buy gets an order here, with its receipt and payment status."
          action={
            <Button asChild>
              <Link href="/">Browse courses</Link>
            </Button>
          }
        />
      ) : null}
      {data.content.length > 0 ? (
        <div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.content.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-extrabold">#{order.id}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                    <TableCell className="font-extrabold tabular-nums">{formatMoney(order.totalAmount, order.currency)}</TableCell>
                    <TableCell>
                      <StatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant={order.status === "PENDING" ? "default" : "outline"} size="sm">
                        <Link href={`/orders/${order.id}`} aria-label={`${order.status === "PENDING" ? "Pay" : "View"} order ${order.id}`}>
                          {order.status === "PENDING" ? "Pay" : "View"}
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Pager page={data} onPageChange={setPage} />
        </div>
      ) : null}
    </MarketplaceLayout>
  );
}
