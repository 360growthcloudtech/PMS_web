"use client"

// Reusable AG Grid cell renderers and value formatters.
import type { ColDef, GridOptions, ICellRendererParams, ValueFormatterParams } from "ag-grid-community"
import { PatientAvatar } from "@/components/patient-avatar"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { getPatient } from "@/lib/data"
import { formatDate, formatINR, formatTime, initials } from "@/lib/format"
import type { Patient } from "@/lib/types"

export const inrFormatter = (p: ValueFormatterParams) => (p.value == null ? "" : formatINR(p.value))
export const dateFormatter = (p: ValueFormatterParams) => (p.value ? formatDate(p.value) : "")
export const timeFormatter = (p: ValueFormatterParams) => (p.value ? formatTime(p.value) : "")

export function StatusCell(p: ICellRendererParams) {
  return p.value ? <StatusBadge status={String(p.value)} /> : null
}

/** For lists of patients: rows tall enough for the picture in `PatientCell`. */
export const PATIENT_GRID: GridOptions<Patient> = {
  rowHeight: 60,
  // Headers only sort; the page has its own search and filters.
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 110, cellStyle: { lineHeight: "58px" } },
}

export function PatientCell({ data }: ICellRendererParams<Patient>) {
  if (!data) return null
  return (
    <div className="flex h-full items-center gap-3">
      <PatientAvatar patient={data} />
      <div className="min-w-0 leading-tight">
        <div className="truncate font-medium">{data.name}</div>
        <div className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{data.uhid}</div>
      </div>
    </div>
  )
}

export function PersonCell({ value, data }: ICellRendererParams & { data?: { uhid?: string; subtitle?: string } }) {
  if (!value) return null
  return (
    <div className="flex h-full items-center gap-2.5">
      <Avatar size="sm">
        <AvatarFallback className="bg-primary/10 text-[10px] text-primary">{initials(String(value))}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 leading-tight">
        <div className="truncate font-medium">{value}</div>
        {(data?.uhid || data?.subtitle) && (
          <div className="truncate font-mono text-[11px] text-muted-foreground">{data.uhid ?? data.subtitle}</div>
        )}
      </div>
    </div>
  )
}

/** Renders a patient from a `patientId` field value. */
export function PatientIdCell({ value }: ICellRendererParams) {
  const p = value ? getPatient(String(value)) : undefined
  if (!p) return null
  return (
    <div className="flex h-full items-center gap-2.5">
      <Avatar size="sm">
        <AvatarFallback className="bg-primary/10 text-[10px] text-primary">{initials(p.name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 leading-tight">
        <div className="truncate font-medium">{p.name}</div>
        <div className="truncate font-mono text-[11px] text-muted-foreground">{p.uhid}</div>
      </div>
    </div>
  )
}

const nameAndId = (id: string) => {
  const p = getPatient(id)
  return p ? `${p.name} (${p.uhid})` : ""
}
/** The patient of a row that has a `patientId`; search, sorting and the CSV use the name. */
export const PATIENT_ID_COLUMN: ColDef<{ patientId: string }> = {
  field: "patientId",
  headerName: "Patient",
  cellRenderer: PatientIdCell,
  valueFormatter: (p) => nameAndId(p.value),
  getQuickFilterText: (p) => nameAndId(p.value),
  comparator: (a, b) => nameAndId(a).localeCompare(nameAndId(b)),
}

export function TagsCell({ value }: ICellRendererParams) {
  const tags = (value as string[] | undefined) ?? []
  if (!tags.length) return <span className="text-muted-foreground">—</span>
  // AG Grid sets line-height to the row height, so pin the chip height explicitly.
  return (
    <div className="flex h-full items-center gap-1 overflow-hidden leading-none" title={tags.join(", ")}>
      {tags.map((t) => (
        <span
          key={t}
          className="inline-flex h-5 shrink-0 items-center rounded-full bg-muted px-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground"
        >
          {t}
        </span>
      ))}
    </div>
  )
}

export function ProgressCell({ value }: ICellRendererParams) {
  const pct = Math.round(Number(value ?? 0) * 100)
  return (
    <div className="flex h-full items-center gap-2">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-9 text-right text-xs tabular-nums">{pct}%</span>
    </div>
  )
}
