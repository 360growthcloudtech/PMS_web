"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { ArrowRight, Boxes, CalendarDays, Lock, Package, Receipt, Stethoscope, Tags, Users, type LucideIcon } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, StatusCell } from "@/components/grid-cells"
import { useAreaData, type AreaRow } from "@/components/modules/user-management/area-data"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { OneScreen, Pane } from "@/components/workbench"
import { filterName } from "@/lib/data"
import { AREA_IDS, atLeast, HOME, USER_AREAS, USER_LEVELS, type UserArea, type UserLevel, type UserLevels } from "@/lib/user-access"

export function NoAccess() {
  return (
    <div className="mx-auto grid max-w-md justify-items-center gap-2 rounded-2xl border bg-card p-10 text-center shadow-xs">
      <Lock className="size-6 text-muted-foreground" aria-hidden />
      <h1 className="font-semibold">You do not have access to this page</h1>
      <p className="text-sm text-muted-foreground">The super admin can change this under User management.</p>
    </div>
  )
}

function Numbers({ area }: { area: UserArea }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3">
      {useAreaData(area).numbers.map((n) => (
        <div key={n.label} className="flex flex-col-reverse">
          <dt className="text-xs text-muted-foreground">{n.label}</dt>
          <dd className="text-lg leading-tight font-semibold tabular-nums">{n.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function RecordDialog({ row, onClose }: { row: AreaRow; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{row.title}</DialogTitle>
          <DialogDescription>You can read this, not change it</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {row.facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {row.lines && row.lines.rows.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                {row.lines.head.map((h) => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {row.lines.rows.map((r, i) => (
                <TableRow key={i}>
                  {r.map((x, j) => (
                    <TableCell key={j}>{x}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The page of an area for a user who may not edit it. */
export function AreaPage({ area, level }: { area: UserArea; level: UserLevel }) {
  const { branch } = useBranch()
  const { numbers, columns, rows } = useAreaData(area)
  const [open, setOpen] = useState<AreaRow>()
  const { label } = USER_AREAS[area]
  const full = atLeast(level, "view")
  const columnDefs = useMemo<ColDef<AreaRow>[]>(
    () =>
      columns.map((c, i) => ({
        colId: c.label,
        headerName: c.label,
        minWidth: 110,
        valueGetter: (p) => p.data?.cells[i],
        ...(c.kind === "date" && { valueFormatter: dateFormatter }),
        ...(c.kind === "money" && { valueFormatter: inrFormatter }),
        ...(c.kind === "status" && { cellRenderer: StatusCell }),
      })),
    [columns]
  )
  return (
    <OneScreen title={label}>
      {numbers.length > 0 && (
        <Pane icon={ICONS[area]} title={`${label} in numbers`} note={filterName(branch)} actions={<Badge variant="secondary">Your access: {USER_LEVELS[level].label}</Badge>} className="shrink-0">
          <Numbers area={area} />
        </Pane>
      )}
      {atLeast(level, "list") && (
        <DataGrid fill key={area} rowData={rows} columnDefs={columnDefs} searchPlaceholder="Search this list…" title={<span className="text-[13px] text-muted-foreground">{full ? "Click a row to open the full record" : "The full record is not part of your access"}</span>} onRowClicked={full ? setOpen : undefined} />
      )}
      {open && <RecordDialog row={open} onClose={() => setOpen(undefined)} />}
    </OneScreen>
  )
}

const ICONS: Partial<Record<UserArea, LucideIcon>> = { billing: Receipt, appointments: CalendarDays, patients: Users, packages: Package, inventory: Boxes, staff: Stethoscope, prices: Tags }

/** First page of a user who does not get the dashboard. */
export function UserHome({ levels }: { levels: UserLevels }) {
  const { branch } = useBranch()
  const areas = AREA_IDS.filter((id) => USER_AREAS[id].page && USER_AREAS[id].options.includes("numbers") && atLeast(levels[id], "numbers"))
  if (!areas.length) return <NoAccess />
  return (
    <div className="space-y-3">
      <h1 className="text-sm text-muted-foreground">{filterName(branch)}</h1>
      <div className="grid gap-3 xl:grid-cols-2">
        {areas.map((id) => (
          <Pane
            key={id}
            icon={ICONS[id]}
            title={USER_AREAS[id].label}
            actions={
              <Link href={`${HOME}${USER_AREAS[id].page}`} aria-label={`Open ${USER_AREAS[id].label}`} className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[13px] font-medium text-primary outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring">
                Open <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          >
            <Numbers area={id} />
          </Pane>
        ))}
      </div>
    </div>
  )
}
