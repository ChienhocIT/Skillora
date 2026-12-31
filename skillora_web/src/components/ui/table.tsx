"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Below 768px each row becomes a small stacked list (see `.stack-table`), so
 * the explicit ARIA roles keep the table readable for screen readers there.
 * Each cell takes its label from the matching column header.
 */
function Table({ className, ...props }: React.ComponentProps<"table">) {
  const ref = React.useRef<HTMLTableElement>(null)

  React.useEffect(() => {
    const table = ref.current
    if (!table) return
    const labels = [...table.querySelectorAll("thead th")].map(
      (head) => head.textContent?.trim() ?? ""
    )
    for (const row of table.querySelectorAll<HTMLTableRowElement>("tbody tr")) {
      if (row.cells.length !== labels.length) continue
      ;[...row.cells].forEach((cell, index) => {
        cell.dataset.label = labels[index]
      })
    }
  })

  return (
    <div data-slot="table-container" className="relative w-full md:overflow-x-auto">
      <table
        ref={ref}
        role="table"
        data-slot="table"
        className={cn("stack-table w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead role="rowgroup" data-slot="table-header" className={className} {...props} />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      role="rowgroup"
      data-slot="table-body"
      className={cn("[&_tr+tr]:border-t-[1.5px] [&_tr+tr]:border-dashed", className)}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      role="row"
      data-slot="table-row"
      className={cn("transition-colors", className)}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      role="columnheader"
      data-slot="table-head"
      className={cn(
        "h-11 bg-muted px-3.5 text-left align-middle text-xs font-extrabold whitespace-nowrap first:rounded-l-xl last:rounded-r-xl",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      role="cell"
      data-slot="table-cell"
      className={cn("px-3.5 py-3.5 align-middle", className)}
      {...props}
    />
  )
}

export { Table, TableHeader, TableBody, TableHead, TableRow, TableCell }
