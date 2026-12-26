"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { Select } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { CalendarRange, Check, Eye, EyeOff, Hourglass, Star, ThumbsDown, X } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, PATIENT_ID_COLUMN } from "@/components/grid-cells"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Tip } from "@/components/ui/tooltip"
import { setReviewStatus, useReviews } from "@/components/use-reviews"
import { OneScreen, StatStrip, type Stat } from "@/components/workbench"
import { addDays, branchName, getPatient, inBranch, isSeveral, staffName, TODAY } from "@/lib/data"
import type { Feedback } from "@/lib/types"
import { cn } from "@/lib/utils"

type View = "all" | Feedback["status"] | "low"
const inView = (f: Feedback, view: View) => view === "all" || (view === "low" ? f.rating <= 3 : f.status === view)

type Period = [string | null, string | null]
const ANY_TIME: Period = [null, null]
const PERIODS = [
  { value: [TODAY, TODAY] as [string, string], label: "Today" },
  { value: [addDays(TODAY, -6), TODAY] as [string, string], label: "Last 7 days" },
  { value: [addDays(TODAY, -29), TODAY] as [string, string], label: "Last 30 days" },
]

function change(ids: string[], status: Feedback["status"]) {
  const undo = setReviewStatus(ids, status)
  const what = ids.length > 1 ? `${ids.length} reviews are` : "Review is"
  toast.success(`${what} now ${status.toLowerCase()}`, { description: status === "Active" ? "Others can see it." : "Only the clinic can see it.", action: { label: "Undo", onClick: undo } })
}

function RatingCell({ value }: ICellRendererParams<Feedback, number>) {
  if (!value) return null
  return (
    <span role="img" aria-label={`${value} of 5 stars`} className="tracking-tight text-amber-500">
      {"★".repeat(value)}
      <span className="text-muted-foreground/30">{"★".repeat(5 - value)}</span>
    </span>
  )
}

/** One line in the table; the rest shows on hover. */
function CommentCell({ value }: ICellRendererParams<Feedback, string>) {
  return (
    <Tip label={<span className="text-[13px] leading-relaxed whitespace-normal">{value}</span>} side="bottom">
      <span className="block truncate">{value}</span>
    </Tip>
  )
}

/** A new review waits for a yes or no; after that it can be switched at any time. */
function StatusCell({ data }: ICellRendererParams<Feedback>) {
  if (!data) return null
  const name = getPatient(data.patientId)?.name
  if (data.status === "New")
    return (
      <div className="flex h-full items-center gap-1.5">
        <Button variant="outline" size="sm" className="border-emerald-600/40 text-xs! text-emerald-700 hover:bg-emerald-600 hover:text-white" aria-label={`Approve the review by ${name}`} onClick={() => change([data.id], "Active")}>
          <Check /> Approve
        </Button>
        <Button variant="outline" size="sm" className="border-rose-600/40 text-xs! text-rose-700 hover:bg-rose-600 hover:text-white" aria-label={`Reject the review by ${name}`} onClick={() => change([data.id], "Inactive")}>
          <X /> Reject
        </Button>
      </div>
    )
  const active = data.status === "Active"
  return (
    <div className="flex h-full items-center gap-2">
      <Switch size="sm" checked={active} aria-label={`Show the review by ${name}`} onCheckedChange={(on) => change([data.id], on ? "Active" : "Inactive")} />
      <span className={cn("text-xs font-medium", active ? "text-emerald-700" : "text-muted-foreground")}>{data.status}</span>
    </div>
  )
}

const GRID: GridOptions<Feedback> = {
  rowHeight: 48,
  headerHeight: 36,
  getRowId: (p) => p.data.id,
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 100, cellStyle: { lineHeight: "46px" } },
  rowSelection: { mode: "multiRow", selectAll: "filtered", enableClickSelection: false },
  selectionColumnDef: { pinned: "left", width: 44 },
}

/** Any number of star ratings; none picked means all of them. */
function StarFilter({ rows, value, onChange }: { rows: Feedback[]; value: number[]; onChange: (stars: number[]) => void }) {
  return (
    <div role="group" aria-label="Stars" className="flex shrink-0 rounded-lg border bg-card p-0.5">
      {[5, 4, 3, 2, 1].map((n) => {
        const on = value.includes(n)
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            aria-label={`${n} stars`}
            onClick={() => onChange(on ? value.filter((v) => v !== n) : [...value, n])}
            className={cn("flex h-[26px] items-center gap-0.5 rounded-md px-2 text-[13px]! transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", on && "bg-primary text-primary-foreground hover:bg-primary")}
          >
            {n}
            <Star className="size-3 fill-amber-400 text-amber-400" />
            <span className="ml-0.5 text-xs tabular-nums opacity-70">{rows.filter((f) => f.rating === n).length}</span>
          </button>
        )
      })}
    </div>
  )
}

export function FeedbackModule() {
  const { branch } = useBranch()
  const reviews = useReviews()
  const [view, setView] = useState<View>("all")
  const [stars, setStars] = useState<number[]>([])
  const [doctor, setDoctor] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>(ANY_TIME)
  const [picked, setPicked] = useState<string[]>([])

  const rows = useMemo(() => inBranch(reviews, branch), [reviews, branch])
  const doctors = useMemo(() => [...new Set(rows.map((f) => f.doctorId))].map((value) => ({ value, label: staffName(value) })).sort((a, b) => a.label.localeCompare(b.label)), [rows])
  // A doctor of another branch stops counting when the branch changes.
  const doctorId = doctors.some((d) => d.value === doctor) ? doctor : null
  const beforeStars = useMemo(() => rows.filter((f) => inView(f, view) && (!doctorId || f.doctorId === doctorId) && (!period[0] || f.date >= period[0]) && (!period[1] || f.date <= period[1])), [rows, view, doctorId, period])
  const shown = useMemo(() => beforeStars.filter((f) => !stars.length || stars.includes(f.rating)), [beforeStars, stars])
  const selected = picked.filter((id) => shown.some((f) => f.id === id))
  const filtered = !!stars.length || !!doctorId || !!period[0]

  const cols = useMemo<ColDef<Feedback>[]>(
    () => [
      { ...PATIENT_ID_COLUMN, minWidth: 190, flex: 1.3 } as ColDef<Feedback>,
      { field: "date", valueFormatter: dateFormatter, minWidth: 115, sort: "desc" },
      { field: "rating", cellRenderer: RatingCell, minWidth: 100 },
      { field: "comment", cellRenderer: CommentCell, minWidth: 240, flex: 3.4, sortable: false },
      { field: "doctorId", headerName: "Doctor", valueFormatter: (p) => staffName(p.value), getQuickFilterText: (p) => staffName(p.value), minWidth: 145 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), getQuickFilterText: (p) => branchName(p.value), hide: !isSeveral(branch), minWidth: 130 },
      // Only in the CSV.
      { field: "sentToGoogle", headerName: "Asked for a Google review", hide: true, context: { exportHidden: true }, cellDataType: false, valueFormatter: (p) => (p.value ? "Yes" : "No"), getQuickFilterText: () => "" },
      { field: "status", cellRenderer: StatusCell, minWidth: 190, flex: 0, width: 190, headerTooltip: "Active reviews can be seen by others" },
      {
        colId: "view",
        headerName: "",
        pinned: "right",
        width: 68,
        minWidth: 68,
        flex: 0,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }: ICellRendererParams<Feedback>) =>
          data && (
            <div className="flex h-full items-center">
              <Tip label="View patient" side="left">
                <Link href={`/super-admin/patients/${data.patientId}`} prefetch={false} aria-label={`View ${getPatient(data.patientId)?.name}`} className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary transition-colors outline-none hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                  <Eye className="size-4" />
                </Link>
              </Tip>
            </div>
          ),
      },
    ],
    [branch]
  )
  const gridOptions = useMemo<GridOptions<Feedback>>(() => ({ ...GRID, onSelectionChanged: (e) => setPicked(e.api.getSelectedRows().map((f) => f.id)) }), [])

  const count = (v: View) => rows.filter((f) => inView(f, v)).length
  const average = rows.length ? (rows.reduce((s, f) => s + f.rating, 0) / rows.length).toFixed(1) : "–"
  const stats: Stat<View>[] = [
    { id: "all", label: `Reviews · ${average} ★ average`, hint: "All reviews from your patients", icon: Star, tone: "amber", value: rows.length },
    { id: "New", label: "To approve", hint: "New reviews waiting for your yes or no", icon: Hourglass, tone: "sky", value: count("New") },
    { id: "Active", label: "Active", hint: "Approved. Others can see them.", icon: Eye, tone: "emerald", value: count("Active") },
    { id: "Inactive", label: "Inactive", hint: "Only the clinic can see them", icon: EyeOff, tone: "violet", value: count("Inactive") },
    { id: "low", label: "3 stars or less", hint: "Patients who were not happy. A call may help.", icon: ThumbsDown, tone: "rose", value: count("low") },
  ]

  const toolbar = selected.length ? (
    <div role="group" aria-label="Selected reviews" className="flex items-center gap-2">
      <span className="text-[13px] font-medium" aria-live="polite">
        {selected.length} selected
      </span>
      <Button size="sm" className="text-[13px]!" onClick={() => change(selected, "Active")}>
        <Check /> Approve
      </Button>
      <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => change(selected, "Inactive")}>
        <X /> Reject
      </Button>
    </div>
  ) : (
    <>
      {filtered && (
        <Button
          variant="ghost"
          size="sm"
          className="text-[13px]!"
          onClick={() => {
            setStars([])
            setDoctor(null)
            setPeriod(ANY_TIME)
          }}
        >
          <X /> Clear
        </Button>
      )}
      <StarFilter rows={beforeStars} value={stars} onChange={setStars} />
      <Select size="xs" className="w-40" aria-label="Doctor" placeholder="Any doctor" clearable searchable data={doctors} value={doctorId} onChange={setDoctor} />
      <DatePickerInput type="range" size="xs" className="w-48" aria-label="Date" placeholder="Any date" valueFormat="DD MMM" allowSingleDateInRange clearable leftSection={<CalendarRange className="size-3.5" />} presets={PERIODS} maxDate={TODAY} defaultDate={TODAY} value={period} onChange={setPeriod} />
    </>
  )

  return (
    <OneScreen title="Feedback">
      <div className="flex shrink-0">
        <StatStrip label="Show" stats={stats} value={view} onChange={setView} />
      </div>
      <DataGrid fill gridOptions={gridOptions} rowData={shown} columnDefs={cols} toolbar={toolbar} exportName="reviews" searchPlaceholder="Search patient or comment…" />
    </OneScreen>
  )
}
