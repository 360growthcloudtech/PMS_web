"use client"

import { Fragment } from "react"
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { inFilter, zoneFilter, ZONES, type BranchFilter } from "@/lib/data"
import type { Branch } from "@/lib/types"
import { cn } from "@/lib/utils"

/** All branches → a zone → one branch. `within` limits it to one zone; `groups` off leaves only single branches. */
export function BranchScopeSelect({ value, onChange, branches, within = "all", groups = true, className }: { value: BranchFilter; onChange: (value: BranchFilter) => void; branches: Branch[]; within?: BranchFilter; groups?: boolean; className?: string }) {
  const list = branches.filter((b) => inFilter(b.id, within))
  const zones = [...ZONES, undefined].map((zone) => ({ zone, own: list.filter((b) => b.zone === zone) })).filter((z) => z.own.length)
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className={className} aria-label="Zone or branch">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {groups && within === "all" && <SelectItem value="all">All branches</SelectItem>}
        {zones.map(({ zone, own }, i) => (
          <Fragment key={zone ?? "none"}>
            {groups && (i > 0 || within === "all") && <SelectSeparator />}
            {groups && zone && (
              <SelectItem value={zoneFilter(zone)} className="font-semibold">
                {zone} zone
              </SelectItem>
            )}
            {own.map((b) => (
              <SelectItem key={b.id} value={b.id} className={cn(groups && zone && "pl-5")}>
                {b.name} · {b.city}
              </SelectItem>
            ))}
          </Fragment>
        ))}
      </SelectContent>
    </Select>
  )
}
