"use client"

import { useState } from "react"
import { NumberInput, Select } from "@mantine/core"
import { ArrowRight, Coins, Minus, Plus } from "lucide-react"
import { toast } from "sonner"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { Segments } from "@/components/workbench"
import { adjustPoints } from "@/components/use-clinic-records"
import { formatNumber } from "@/lib/format"
import { tierFor } from "@/lib/loyalty"
import type { Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

export type PointsChange = "add" | "remove"

const REASONS: Record<PointsChange, string[]> = {
  add: ["Goodwill", "Birthday bonus", "Referral reward", "Missed on a bill", "Correction"],
  remove: ["Correction", "Given by mistake", "Bill refunded", "Points expired"],
}
const QUICK = [50, 100, 250, 500]

/** Give a patient points or take some away. */
export function PointsDialog({ patients, patientId: initialId, change: initialChange = "add", onClose }: { patients: Patient[]; patientId?: string; change?: PointsChange; onClose: () => void }) {
  const [patientId, setPatientId] = useState<string | null>(initialId ?? null)
  const [change, setChange] = useState(initialChange)
  const [amount, setAmount] = useState<number | string>("")
  const [reason, setReason] = useState(REASONS[initialChange][0])

  const patient = patients.find((p) => p.id === patientId)
  const balance = patient?.loyaltyPoints ?? 0
  const points = Number(amount) || 0
  const after = change === "add" ? balance + points : balance - points
  const problem = !patient ? "Choose a patient" : change === "remove" && !balance ? "This patient has no points to remove" : !points ? "Enter the points" : after < 0 ? `Only ${formatNumber(balance)} points can be removed` : ""
  const before = tierFor(balance).tier
  const next = tierFor(Math.max(0, after)).tier

  const save = () => {
    if (!patient) return
    const undo = adjustPoints(patient.id, after - balance, reason)
    toast.success(`${formatNumber(points)} points ${change === "add" ? "added to" : "removed from"} ${patient.name}`, {
      description: `Balance is now ${formatNumber(after)}`,
      action: { label: "Undo", onClick: undo },
    })
    onClose()
  }

  return (
    <FormDialog icon={Coins} title="Change points" description="Saved in the patient's points history with your name" problem={problem} submit={change === "add" ? "Add points" : "Remove points"} onSubmit={save} onClose={onClose} className="sm:max-w-md">
      <Select
        label="Patient"
        required
        searchable
        limit={50}
        placeholder="Search name, UHID or mobile"
        nothingFoundMessage="Nobody found"
        data={patients.map((p) => ({ value: p.id, label: `${p.name} · ${p.uhid} · ${p.phone}` }))}
        value={patientId}
        onChange={setPatientId}
        comboboxProps={inDialog}
      />
      <Segments
        label="Add or remove"
        options={[
          { value: "add", label: <span className="flex items-center gap-1"><Plus className="size-3.5" /> Add</span> },
          { value: "remove", label: <span className="flex items-center gap-1"><Minus className="size-3.5" /> Remove</span> },
        ]}
        value={change}
        onChange={(v) => {
          setChange(v)
          setReason(REASONS[v][0])
        }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberInput label="Points" required placeholder="0" min={0} max={100000} clampBehavior="strict" allowDecimal={false} allowNegative={false} thousandSeparator="," thousandsGroupStyle="lakh" hideControls value={amount} onChange={setAmount} />
        <Select label="Reason" allowDeselect={false} data={REASONS[change]} value={reason} onChange={(v) => v && setReason(v)} comboboxProps={inDialog} />
      </div>
      <div role="group" aria-label="Quick amounts" className="flex flex-wrap gap-1.5">
        {QUICK.map((q) => (
          <button key={q} type="button" aria-pressed={points === q} onClick={() => setAmount(q)} className={cn("rounded-full border px-3 py-1 text-xs! tabular-nums outline-none hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring", points === q && "border-primary bg-primary/10 text-primary")}>
            {q}
          </button>
        ))}
      </div>
      {patient && (
        <div className="flex items-center gap-3 rounded-xl border bg-muted/40 px-4 py-3" aria-live="polite">
          <div>
            <p className="text-xs text-muted-foreground">Now · {before.name}</p>
            <p className="text-lg font-semibold tabular-nums">{formatNumber(balance)}</p>
          </div>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
          <div>
            <p className="text-xs text-muted-foreground">After · {next.name}</p>
            <p className={cn("text-lg font-semibold tabular-nums", after < 0 ? "text-destructive" : after > balance ? "text-emerald-600 dark:text-emerald-400" : after < balance && "text-rose-600 dark:text-rose-400")}>{after < 0 ? "Not enough" : formatNumber(after)}</p>
          </div>
          {after >= 0 && next.min > before.min && <span className="ml-auto rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">Moves up to {next.name}</span>}
          {after >= 0 && next.min < before.min && <span className="ml-auto rounded-full bg-muted px-2.5 py-1 text-xs font-medium">Drops to {next.name}</span>}
        </div>
      )}
    </FormDialog>
  )
}
