import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatBalance, formatDate } from "@/lib/format";
import type { RevenueEntry } from "@/lib/types";

/** Ledger lines: what was sold or returned and how the money was shared. */
export function RevenueTable({ entries, shareLabel = "Instructor earns", state }: {
  entries: RevenueEntry[];
  shareLabel?: string;
  /** Where the money of a line is now. Left out when every line is in the same place. */
  state?: (entry: RevenueEntry) => string;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Course</TableHead>
          <TableHead className="text-right">Price paid</TableHead>
          <TableHead className="text-right">Fees</TableHead>
          <TableHead className="text-right">{shareLabel}</TableHead>
          {state ? <TableHead>Status</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell className="whitespace-normal">
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold">{entry.courseTitle}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground max-md:justify-end">
                  {entry.type === "REFUND" ? <Badge variant="secondary">Refund</Badge> : null}
                  {formatDate(entry.createdAt)}
                </p>
              </div>
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatBalance(entry.grossAmount, entry.currency)}</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatBalance(entry.platformFee + entry.gatewayFee + entry.taxAmount, entry.currency)}
            </TableCell>
            <TableCell className="text-right text-[15px] font-extrabold tabular-nums">
              {formatBalance(entry.netAmount, entry.currency)}
            </TableCell>
            {state ? <TableCell className="whitespace-normal">{state(entry)}</TableCell> : null}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
