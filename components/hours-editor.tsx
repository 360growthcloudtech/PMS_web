"use client"

import { TextInput } from "@mantine/core"
import { Copy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Segments } from "@/components/workbench"
import { DAYS, DEFAULT_SHIFT, modeOf, VISIT_MODES } from "@/lib/schedule"
import type { VisitMode, WeekHours } from "@/lib/types"

const MODES = (Object.keys(VISIT_MODES) as VisitMode[]).map((value) => ({ value, label: VISIT_MODES[value] }))

export function HoursEditor({ value, onChange, modes, place }: { value: WeekHours; onChange: (hours: WeekHours) => void; /** Also ask how patients are seen; for people who treat. */ modes?: boolean; /** For a branch, not a person. */ place?: boolean }) {
  const first = value.find(Boolean)
  const set = (i: number, shift: WeekHours[number]) => onChange(value.map((s, x) => (x === i ? shift : s)))
  return (
    <div className="space-y-2">
      <div className="divide-y rounded-lg border">
        {value.map((shift, i) => (
          <div key={DAYS[i]} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-[13px]">
            <Switch size="sm" checked={!!shift} aria-label={`${place ? "Open" : "Works"} on ${DAYS[i]}`} onCheckedChange={(on) => set(i, on ? { ...(first ?? DEFAULT_SHIFT) } : null)} />
            <span className="w-9 font-medium">{DAYS[i]}</span>
            {shift ? (
              <>
              <span className="flex items-center gap-2">
                <TextInput size="xs" type="time" className="w-28" aria-label={`${DAYS[i]} start`} value={shift.start} onChange={(e) => set(i, { ...shift, start: e.currentTarget.value })} />
                <span className="text-muted-foreground">to</span>
                <TextInput size="xs" type="time" className="w-28" aria-label={`${DAYS[i]} end`} value={shift.end} onChange={(e) => set(i, { ...shift, end: e.currentTarget.value })} />
              </span>
              {modes && <Segments label={`${DAYS[i]} visit type`} className="ml-auto" options={MODES} value={modeOf(shift)} onChange={(mode) => set(i, { ...shift, mode })} />}
              </>
            ) : (
              <span className="text-muted-foreground">{place ? "Closed" : "Day off"}</span>
            )}
          </div>
        ))}
      </div>
      {first && (
        <Button type="button" variant="outline" size="sm" className="text-[13px]!" onClick={() => onChange(value.map((s) => s && { ...first }))}>
          <Copy /> Use {DAYS[value.indexOf(first)]}&rsquo;s timing for every {place ? "open" : "working"} day
        </Button>
      )}
    </div>
  )
}
