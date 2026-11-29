"use client"

import { useState } from "react"
import dayjs from "dayjs"
import { Select as MantineSelect } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { CalendarRange } from "lucide-react"
import { addDays, TODAY } from "@/lib/data"
import { dayDiff } from "@/lib/data/seed"

export interface DateRangeValue {
  from: string
  to: string
}

const PRESETS = [
  { key: "today", label: "Today", from: TODAY, to: TODAY },
  { key: "7", label: "Last 7 days", from: addDays(TODAY, -6), to: TODAY },
  { key: "30", label: "Last 30 days", from: addDays(TODAY, -29), to: TODAY },
  { key: "45", label: "Last 45 days", from: addDays(TODAY, -44), to: TODAY },
]

export function DateRangeFilter({
  value,
  onChange,
  presets = PRESETS,
}: {
  value: DateRangeValue
  onChange: (next: DateRangeValue) => void
  presets?: typeof PRESETS
}) {
  const [draftRange, setDraftRange] = useState<[Date | null, Date | null] | null>(null)
  const activePreset = presets.find((p) => p.from === value.from && p.to === value.to)?.key ?? "custom"

  const pickerValue: [Date | null, Date | null] = draftRange ?? [
    value.from ? dayjs(value.from).toDate() : null,
    value.to ? dayjs(value.to).toDate() : null,
  ]

  return (
    <div className="flex flex-wrap items-center gap-2">
      <MantineSelect
        size="xs"
        aria-label="Date range preset"
        value={activePreset}
        onChange={(k) => {
          const p = presets.find((x) => x.key === k)
          if (p) {
            setDraftRange(null)
            onChange({ from: p.from, to: p.to })
          }
        }}
        data={[
          ...presets.map((p) => ({ value: p.key, label: p.label })),
          ...(activePreset === "custom" ? [{ value: "custom", label: "Custom range" }] : []),
        ]}
        allowDeselect={false}
        className="w-32"
      />
      <DatePickerInput
        type="range"
        size="xs"
        leftSection={<CalendarRange className="size-3.5" />}
        placeholder="Pick date range"
        valueFormat="DD MMM YYYY"
        value={pickerValue}
        onChange={([start, end]) => {
          const s = start ? dayjs(start).toDate() : null
          const e = end ? dayjs(end).toDate() : null
          if (s && e) {
            setDraftRange(null)
            onChange({
              from: dayjs(s).format("YYYY-MM-DD"),
              to: dayjs(e).format("YYYY-MM-DD"),
            })
          } else if (s) {
            setDraftRange([s, null])
          } else {
            setDraftRange(null)
          }
        }}
        allowSingleDateInRange
        className="w-56"
      />
    </div>
  )
}

export function rangeDays(value: DateRangeValue) {
  return Math.max(1, dayDiff(value.to, value.from) + 1)
}
