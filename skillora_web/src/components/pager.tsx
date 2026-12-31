import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { PageResponse } from "@/lib/types";

export function Pager({
  page,
  onPageChange,
}: {
  page: Pick<PageResponse<unknown>, "page" | "totalPages" | "first" | "last">;
  onPageChange: (page: number) => void;
}) {
  if (page.totalPages <= 1 && page.first) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-dashed pt-5">
      <p className="text-sm font-medium text-muted-foreground">
        Page {page.page + 1} of {Math.max(page.totalPages, 1)}
      </p>
      <div className="flex gap-3">
        <Button variant="outline" size="sm" disabled={page.first} onClick={() => onPageChange(Math.max(0, page.page - 1))}>
          <ChevronLeft aria-hidden="true" /> Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page.last} onClick={() => onPageChange(page.page + 1)}>
          Next <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
