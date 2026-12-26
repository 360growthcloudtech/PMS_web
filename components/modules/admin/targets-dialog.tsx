"use client"

import { useState } from "react"
import { NumberInput } from "@mantine/core"
import { Target } from "lucide-react"
import { toast } from "sonner"
import { FormDialog } from "@/components/form-dialog"
import { saveTargets, useClinicSettings } from "@/components/use-clinic-settings"
import { branchName, MARKET_BUCKETS } from "@/lib/data"
import { formatINR, formatINRCompact, formatMonth, formatNumber } from "@/lib/format"
import { clinicScorecard, type ClinicTargets, nextMonth, targetsFor } from "@/lib/targets"
import type { MarketBucket } from "@/lib/types"

const MAIN = [
  { key: "collection", label: "Collection", money: true },
  { key: "sessions", label: "Sessions", money: false },
  { key: "newCustomers", label: "New customers", money: false },
  { key: "existingCustomers", label: "Existing customers", money: false },
] as const

/** Targets of one clinic for one month. Starts from the ones in use, so usually only a few change. */
export function TargetsDialog({ branchId, month, onClose }: { branchId: string; month: string; onClose: () => void }) {
  const { targets } = useClinicSettings()
  const inUse = targetsFor(targets, branchId, month)
  const [main, setMain] = useState<Record<string, number | string>>(() => Object.fromEntries(MAIN.map((f) => [f.key, inUse?.[f.key] ?? ""])))
  const [buckets, setBuckets] = useState<Record<string, number | string>>(() => Object.fromEntries(MARKET_BUCKETS.map((b) => [b, inUse?.buckets[b] ?? ""])))
  const [before] = useState(() => clinicScorecard(branchId, nextMonth(month, -1), targets))
  const last = (label: string) => {
    const row = [...before.lines, ...before.buckets].find((l) => l.label === label)
    const text = row && (row.money ? formatINRCompact(row.done) : formatNumber(row.done))
    return `${formatMonth(before.month)}${before.current ? " so far" : ""}: ${text}`
  }
  const missing = MAIN.find((f) => !Number(main[f.key]))
  const total = MARKET_BUCKETS.reduce((n, b) => n + Number(buckets[b] || 0), 0)

  const field = (label: string, money: boolean, value: number | string, onChange: (v: number | string) => void) => (
    <NumberInput key={label} size="sm" label={label} description={last(label)} placeholder={money ? "₹0" : "0"} prefix={money ? "₹" : undefined} thousandSeparator="," thousandsGroupStyle="lakh" allowDecimal={false} allowNegative={false} hideControls value={value} onChange={onChange} />
  )

  return (
    <FormDialog
      icon={Target}
      title={`${branchName(branchId)}: targets for ${formatMonth(month)}`}
      description="They stay in use for later months too, until you set new ones"
      problem={missing && `Enter the target for ${missing.label.toLowerCase()}`}
      submit="Save targets"
      onClose={onClose}
      onSubmit={() => {
        const next: ClinicTargets = {
          id: `${branchId}:${month}`,
          branchId,
          month,
          collection: Number(main.collection),
          sessions: Number(main.sessions),
          newCustomers: Number(main.newCustomers),
          existingCustomers: Number(main.existingCustomers),
          buckets: Object.fromEntries(MARKET_BUCKETS.map((b) => [b, Number(buckets[b] || 0)])) as Record<MarketBucket, number>,
        }
        saveTargets(next)
        toast.success(`Targets saved for ${branchName(branchId)}`, { description: `From ${formatMonth(month)}` })
        onClose()
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">{MAIN.map((f) => field(f.label, f.money, main[f.key], (v) => setMain((m) => ({ ...m, [f.key]: v }))))}</div>
      <section className="space-y-3 border-t pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Sales by market bucket</h3>
          <p className="text-xs text-muted-foreground">
            Before discounts and GST · together <b className="font-semibold text-foreground tabular-nums">{formatINR(total)}</b>
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">{MARKET_BUCKETS.map((b) => field(b, true, buckets[b], (v) => setBuckets((all) => ({ ...all, [b]: v }))))}</div>
      </section>
    </FormDialog>
  )
}
