"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

// One look for every table: a frame, the same room around every cell, quiet column names and figures on the right.
// On a narrow page each row closes up under its first cell, see theme.css. `stack={false}` keeps a small one a table.
// `plain` is for a side panel: no frame, and the words start on the line of the heading above.
// `small` is for the figures behind a chart: they stay a table on a phone too.
function Table({
  className,
  frame,
  plain = false,
  small = false,
  stack = !plain && !small,
  ...props
}: React.ComponentProps<"table"> & {
  frame?: string
  plain?: boolean
  small?: boolean
  stack?: boolean
}) {
  return (
    <div className="@container w-full">
      <div
        data-slot="table-container"
        data-stack={stack || undefined}
        className={cn(
          "relative w-full overflow-x-auto",
          !plain && "rounded-md border",
          frame
        )}
      >
        <table
          data-slot="table"
          className={cn(
            "w-full caption-bottom text-sm wrap-break-word",
            stack && "[&_:is(th,td):first-child]:min-w-36",
            small &&
              "text-xs [&_:is(th,td)]:px-3 max-sm:[&_:is(th,td)]:px-2 [&_:is(th,td)]:py-2 [&_th]:whitespace-normal",
            plain &&
              "[&_:is(th,td)]:py-2.5 [&_:is(th,td):first-child]:pl-0 [&_:is(th,td):last-child]:pr-0",
            className
          )}
          {...props}
        />
      </div>
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({
  className,
  numeric,
  ...props
}: React.ComponentProps<"th"> & { numeric?: boolean }) {
  return (
    <th
      data-slot="table-head"
      data-numeric={numeric || undefined}
      className={cn(
        "h-10 px-4 text-left align-middle text-xs font-medium whitespace-nowrap text-muted-foreground data-numeric:text-right [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  )
}

// `numeric` is a figure: on the right, one digit under the other.
function TableCell({
  className,
  numeric,
  ...props
}: React.ComponentProps<"td"> & { numeric?: boolean }) {
  return (
    <td
      data-slot="table-cell"
      data-numeric={numeric || undefined}
      className={cn(
        "px-4 py-3 align-top data-numeric:text-right data-numeric:whitespace-nowrap data-numeric:tabular-nums [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
