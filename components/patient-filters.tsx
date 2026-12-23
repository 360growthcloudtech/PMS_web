"use client"

import { useState } from "react"
import dayjs from "dayjs"
import { NumberInput, Select } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { CalendarRange, SlidersHorizontal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { addDays, branchName, TODAY } from "@/lib/data"
import { formatDate, formatNumber } from "@/lib/format"
import type { Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** Pick-any filters: a patient matches when one of their values is selected. */
const LISTS = {
  status: { label: "Status", values: (p: Patient) => [p.status] },
  gender: { label: "Gender", values: (p: Patient) => [p.gender] },
  dues: { label: "Payment", values: (p: Patient) => [p.pendingDue > 0 ? "Has dues" : "No dues"] },
  tags: { label: "Tags", values: (p: Patient) => p.tags },
  branch: { label: "Branch", values: (p: Patient) => [branchName(p.branchId)] },
  city: { label: "City", values: (p: Patient) => (p.city ? [p.city] : []) },
  source: { label: "Source", values: (p: Patient) => [p.source] },
  allergy: { label: "Allergies", values: (p: Patient) => [p.allergies === "None known" ? "No allergies" : "Has allergies"] },
  blood: { label: "Blood group", values: (p: Patient) => (p.bloodGroup ? [p.bloodGroup] : []) },
  birthMonth: { label: "Birthday month", values: (p: Patient) => (p.dob ? [MONTHS[Number(p.dob.slice(5, 7)) - 1]] : []) },
}

const RANGES = {
  age: { label: "Age", prefix: "", value: (p: Patient) => p.age },
  visits: { label: "Visits", prefix: "", value: (p: Patient) => p.visits },
  spent: { label: "Lifetime value", prefix: "₹", value: (p: Patient) => p.totalSpent },
  due: { label: "Due amount", prefix: "₹", value: (p: Patient) => p.pendingDue },
  points: { label: "Loyalty points", prefix: "", value: (p: Patient) => p.loyaltyPoints },
}

const DATES = {
  lastVisit: { label: "Last visit", value: (p: Patient) => p.lastVisit },
  registered: { label: "Registered on", value: (p: Patient) => p.registeredOn },
}

type ListKey = keyof typeof LISTS
type RangeKey = keyof typeof RANGES
type DateKey = keyof typeof DATES
type Range<T> = [T | null, T | null]

export interface PatientFilters {
  lists: Partial<Record<ListKey, string[]>>
  ranges: Partial<Record<RangeKey, Range<number>>>
  dates: Partial<Record<DateKey, Range<string>>>
}

export const NO_FILTERS: PatientFilters = { lists: {}, ranges: {}, dates: {} }

const LIST_KEYS = Object.keys(LISTS) as ListKey[]
const RANGE_KEYS = Object.keys(RANGES) as RangeKey[]
const DATE_KEYS = Object.keys(DATES) as DateKey[]

const isSet = (r?: Range<unknown>) => !!r && (r[0] != null || r[1] != null)

function within<T extends string | number>(value: T, range?: Range<T>) {
  if (!range) return true
  return (range[0] == null || value >= range[0]) && (range[1] == null || value <= range[1])
}

export function matchesFilters(p: Patient, f: PatientFilters) {
  return (
    LIST_KEYS.every((k) => !f.lists[k]?.length || LISTS[k].values(p).some((v) => f.lists[k]!.includes(v))) &&
    RANGE_KEYS.every((k) => within(RANGES[k].value(p), f.ranges[k])) &&
    DATE_KEYS.every((k) => within(DATES[k].value(p), f.dates[k]))
  )
}

function toggle(f: PatientFilters, key: ListKey, value: string): PatientFilters {
  const now = f.lists[key] ?? []
  return { ...f, lists: { ...f.lists, [key]: now.includes(value) ? now.filter((v) => v !== value) : [...now, value] } }
}

/** One removable entry per value or range in use. */
function activeFilters(f: PatientFilters) {
  const span = (a: string | null, b: string | null) => (a && b ? (a === b ? a : `${a} – ${b}`) : a ? `from ${a}` : `up to ${b}`)
  return [
    ...LIST_KEYS.flatMap((k) =>
      (f.lists[k] ?? []).map((v) => ({ id: `${k}:${v}`, label: `${LISTS[k].label}: ${v}`, without: toggle(f, k, v) }))
    ),
    ...DATE_KEYS.filter((k) => isSet(f.dates[k])).map((k) => {
      const [a, b] = f.dates[k]!
      return { id: k, label: `${DATES[k].label}: ${span(a && formatDate(a), b && formatDate(b))}`, without: { ...f, dates: { ...f.dates, [k]: undefined } } }
    }),
    ...RANGE_KEYS.filter((k) => isSet(f.ranges[k])).map((k) => {
      const show = (n: number | null) => (n == null ? null : RANGES[k].prefix + formatNumber(n))
      const [a, b] = f.ranges[k]!
      return { id: k, label: `${RANGES[k].label}: ${span(show(a), show(b))}`, without: { ...f, ranges: { ...f.ranges, [k]: undefined } } }
    }),
  ]
}

function Chip({ active, count, children, onClick }: { active: boolean; count?: number; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border bg-card px-3 text-xs! font-medium! text-muted-foreground transition-colors outline-none hover:border-primary/40 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        active && "border-primary bg-primary text-primary-foreground hover:border-primary hover:text-primary-foreground"
      )}
    >
      {children}
      {count != null && <span className="tabular-nums opacity-65">{formatNumber(count)}</span>}
    </button>
  )
}

interface FilterProps {
  /** Patients before filtering; options and their counts come from these. */
  patients: Patient[]
  value: PatientFilters
  onChange: (next: PatientFilters) => void
  shown: number
}

const DATE_PRESETS = [
  { label: "Today", value: [TODAY, TODAY] },
  { label: "Last 7 days", value: [addDays(TODAY, -6), TODAY] },
  { label: "Last 30 days", value: [addDays(TODAY, -29), TODAY] },
  { label: "Last 90 days", value: [addDays(TODAY, -89), TODAY] },
  { label: "This year", value: [`${TODAY.slice(0, 4)}-01-01`, TODAY] },
] as { label: string; value: [string, string] }[]

/** Date range for the toolbar, on either the last visit or the registration date. */
export function PatientDateFilter({ value, onChange }: Pick<FilterProps, "value" | "onChange">) {
  const [field, setField] = useState<DateKey>("lastVisit")
  const range = value.dates[field]

  return (
    <div role="group" aria-label="Date range" className="flex max-sm:w-full">
      <Select
        size="xs"
        aria-label="Date to filter by"
        className="w-32"
        classNames={{ input: "rounded-r-none!" }}
        allowDeselect={false}
        data={DATE_KEYS.map((k) => ({ value: k, label: DATES[k].label }))}
        value={field}
        onChange={(k) => {
          if (!k || k === field) return
          // Carry the chosen dates over to the other field.
          if (range) onChange({ ...value, dates: { ...value.dates, [field]: undefined, [k]: range } })
          setField(k as DateKey)
        }}
      />
      <DatePickerInput
        type="range"
        size="xs"
        aria-label={`${DATES[field].label} date range`}
        placeholder="Any date"
        className="w-56 max-sm:flex-1"
        classNames={{ input: "-ml-px rounded-l-none!" }}
        leftSection={<CalendarRange className="size-3.5" />}
        clearable
        allowSingleDateInRange
        maxDate={TODAY}
        defaultDate={TODAY}
        valueFormat="DD MMM YYYY"
        presets={DATE_PRESETS}
        value={range ?? [null, null]}
        onChange={([a, b]) => onChange({ ...value, dates: { ...value.dates, [field]: a || b ? [a, b] : undefined } })}
      />
    </div>
  )
}

/** Everything currently applied, each removable. Renders nothing when no filter is on. */
export function PatientActiveFilters({ patients, value, onChange, shown }: FilterProps) {
  const active = activeFilters(value)
  if (!active.length) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="mr-1 text-muted-foreground" aria-live="polite">
        <b className="font-semibold text-foreground">{formatNumber(shown)}</b> of {formatNumber(patients.length)} match the filters
      </span>
      {active.map((a) => (
        <span key={a.id} className="inline-flex h-6 items-center gap-1 rounded-md bg-primary/10 pr-1 pl-2 font-medium text-primary">
          {a.label}
          <button
            type="button"
            aria-label={`Remove filter ${a.label}`}
            onClick={() => onChange(a.without)}
            className="rounded p-0.5 outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <button type="button" onClick={() => onChange(NO_FILTERS)} className="ml-1 rounded text-xs! font-medium! text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
        Clear all
      </button>
    </div>
  )
}

/** Every filter, in a side panel. Changes apply to the table straight away. */
export function PatientFilterSheet({ patients, value, onChange, shown, singleBranch }: FilterProps & { singleBranch: boolean }) {
  const count = activeFilters(value).length

  const list = (key: ListKey) => {
    const totals = new Map<string, number>()
    for (const p of patients) for (const v of LISTS[key].values(p)) totals.set(v, (totals.get(v) ?? 0) + 1)
    // Keep a selected value visible even when no patient has it any more.
    for (const v of value.lists[key] ?? []) if (!totals.has(v)) totals.set(v, 0)
    const options = [...totals.keys()].sort((a, b) => (key === "birthMonth" ? MONTHS.indexOf(a) - MONTHS.indexOf(b) : totals.get(b)! - totals.get(a)!))
    return (
      <fieldset key={key}>
        <legend className="mb-2 text-xs font-medium text-muted-foreground">{LISTS[key].label}</legend>
        <div className="flex flex-wrap gap-1.5">
          {options.map((v) => (
            <Chip key={v} active={!!value.lists[key]?.includes(v)} count={totals.get(v)} onClick={() => onChange(toggle(value, key, v))}>
              {v}
            </Chip>
          ))}
        </div>
      </fieldset>
    )
  }

  const range = (key: RangeKey) => {
    const now = value.ranges[key] ?? [null, null]
    const input = (i: 0 | 1) => (
      <NumberInput
        size="xs"
        min={0}
        hideControls
        allowDecimal={false}
        thousandSeparator=","
        thousandsGroupStyle="lakh"
        prefix={RANGES[key].prefix}
        placeholder={i ? "Max" : "Min"}
        aria-label={`${RANGES[key].label} ${i ? "maximum" : "minimum"}`}
        value={now[i] ?? ""}
        onChange={(v) => {
          const n = v === "" ? null : Number(v)
          onChange({ ...value, ranges: { ...value.ranges, [key]: i ? [now[0], n] : [n, now[1]] } })
        }}
      />
    )
    return (
      <div key={key} className="grid grid-cols-[1fr_96px_auto_96px] items-center gap-2">
        <span className="text-[13px]">{RANGES[key].label}</span>
        {input(0)}
        <span className="text-xs text-muted-foreground">to</span>
        {input(1)}
      </div>
    )
  }

  const date = (key: DateKey) => (
    <DatePickerInput
      key={key}
      type="range"
      size="xs"
      label={DATES[key].label}
      placeholder="Any time"
      clearable
      allowSingleDateInRange
      maxDate={dayjs(TODAY).toDate()}
      defaultDate={dayjs(TODAY).toDate()}
      valueFormat="DD MMM YYYY"
      value={value.dates[key] ?? [null, null]}
      onChange={([a, b]) =>
        onChange({ ...value, dates: { ...value.dates, [key]: a || b ? [a && dayjs(a).format("YYYY-MM-DD"), b && dayjs(b).format("YYYY-MM-DD")] : undefined } })
      }
      popoverProps={{ withinPortal: false }}
    />
  )

  const section = "space-y-4 border-b px-5 py-5 last:border-b-0"
  const heading = "text-sm font-semibold"

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className={cn(count > 0 && "border-primary/50 text-primary")}>
          <SlidersHorizontal /> Filters
          {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] text-primary-foreground tabular-nums">{count}</span>}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full! gap-0 sm:max-w-md!">
        <SheetHeader className="border-b px-5">
          <SheetTitle>Filter patients</SheetTitle>
          <SheetDescription>The table updates as you choose.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <section className={section}>
            <h3 className={heading}>Profile</h3>
            {(["status", "gender", "tags", "birthMonth"] as const).map(list)}
            {range("age")}
          </section>
          <section className={section}>
            <h3 className={heading}>Visits</h3>
            <div className="grid gap-3 sm:grid-cols-2">{DATE_KEYS.map(date)}</div>
            {range("visits")}
          </section>
          <section className={section}>
            <h3 className={heading}>Payments & loyalty</h3>
            {list("dues")}
            {(["due", "spent", "points"] as const).map(range)}
          </section>
          <section className={section}>
            <h3 className={heading}>Location & source</h3>
            {!singleBranch && list("branch")}
            {(["city", "source"] as const).map(list)}
          </section>
          <section className={section}>
            <h3 className={heading}>Medical</h3>
            {(["allergy", "blood"] as const).map(list)}
          </section>
        </div>
        <SheetFooter className="flex-row border-t px-5">
          <Button variant="outline" disabled={!count} onClick={() => onChange(NO_FILTERS)}>
            Clear all
          </Button>
          <SheetTrigger asChild>
            <Button className="flex-1">Show {formatNumber(shown)} patients</Button>
          </SheetTrigger>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
