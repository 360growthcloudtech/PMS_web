"use client"

import { Segments } from "@/components/workbench"
import { AREA_IDS, areaHint, everyArea, USER_AREAS, USER_LEVELS, type UserLevel, type UserLevels } from "@/lib/user-access"

const LEVELS = Object.keys(USER_LEVELS) as UserLevel[]

/** One level for each area. */
export function AccessMatrix({ value, onChange }: { value: UserLevels; onChange: (levels: UserLevels) => void }) {
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Set every area to" className="flex flex-wrap items-center gap-1.5 text-[13px]">
        <span className="mr-1 font-medium">Set all to</span>
        {LEVELS.map((l) => (
          <button key={l} type="button" title={USER_LEVELS[l].hint} onClick={() => onChange(everyArea(l))} className="h-7 rounded-lg border bg-card px-2.5 text-[13px]! outline-none hover:border-primary/50 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50">
            {USER_LEVELS[l].label}
          </button>
        ))}
      </div>
      <ul className="divide-y rounded-xl border">
        {AREA_IDS.map((id) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2 pr-2 pl-3 text-[13px]">
            <span className="min-w-0 flex-1 basis-56">
              <span className="block font-medium">{USER_AREAS[id].label}</span>
              <span className="block text-xs text-muted-foreground">{areaHint(id, value[id])}</span>
            </span>
            <Segments className="max-w-full overflow-x-auto" label={USER_AREAS[id].label} options={USER_AREAS[id].options.map((o) => ({ value: o, label: USER_LEVELS[o].label }))} value={value[id]} onChange={(level) => onChange({ ...value, [id]: level })} />
          </li>
        ))}
      </ul>
    </div>
  )
}
