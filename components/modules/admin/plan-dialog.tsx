"use client"

import { useState } from "react"
import { MultiSelect, NumberInput, Select, Textarea, TextInput } from "@mantine/core"
import { Package, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { newId, savePlan, useClinicSetup } from "@/components/use-clinic-setup"
import { formatINR } from "@/lib/format"
import { planTax, separatePrice, VALID_MONTHS } from "@/lib/packages"
import type { PackageItem, PackagePlan } from "@/lib/types"

const rupees = { prefix: "₹", thousandSeparator: ",", thousandsGroupStyle: "lakh", min: 0, allowDecimal: false, allowNegative: false, hideControls: true } as const

/** Makes a package, or changes `plan`. Packages already sold stay as they are. */
export function PlanDialog({ plan, onClose }: { plan?: PackagePlan; onClose: () => void }) {
  const { procedures, plans } = useClinicSetup()
  const { branchList } = useBranch()
  const [name, setName] = useState(plan?.name ?? "")
  const [items, setItems] = useState<PackageItem[]>(plan?.items ?? [])
  /** Null follows the separate price. */
  const [typed, setTyped] = useState<number | string | null>(plan?.price ?? null)
  const [months, setMonths] = useState(String(plan?.months ?? 12))
  const [branchIds, setBranchIds] = useState(plan?.branchIds ?? [])
  const [notes, setNotes] = useState(plan?.notes ?? "")

  const clean = name.trim()
  const separate = separatePrice(items)
  const price = Number(typed ?? separate) || 0
  const off = separate && price < separate ? Math.round((1 - price / separate) * 1000) / 10 : 0
  const tax = planTax(items, price)
  const sessions = items.reduce((n, i) => n + i.sessions, 0)
  const taken = plans.some((p) => p.id !== plan?.id && p.name.toLowerCase() === clean.toLowerCase())
  const problem = !clean ? "Enter the package name" : taken ? "A package with this name already exists" : !items.length ? "Add at least one treatment" : sessions < 2 ? "A package needs at least 2 sessions" : !price ? "Enter the package price" : ""

  const save = () => {
    savePlan({ id: plan?.id ?? newId("PP"), active: plan?.active ?? true, name: clean, items, price, months: Number(months), branchIds: branchIds.length ? branchIds : undefined, notes: notes.trim() || undefined })
    toast.success(`${clean} ${plan ? "saved" : "created"}`, { description: plan ? "Packages already sold stay as they were." : "It can now be sold from a patient's page." })
    onClose()
  }

  return (
    <FormDialog icon={Package} title={plan ? "Edit package" : "Create package"} description="Ready packages your team can sell to a patient" problem={problem} submit={plan ? "Save changes" : "Create package"} onSubmit={save} onClose={onClose}>
      <TextInput label="Package name" required placeholder="e.g. Bridal Glow" maxLength={60} value={name} onChange={(e) => setName(e.currentTarget.value)} />
      <section className="space-y-2">
        <p className="text-sm font-medium">
          Treatments <span className="text-destructive">*</span>
        </p>
        {items.length > 0 && (
          <ul className="divide-y rounded-xl border">
            {items.map((item) => {
              const proc = procedures.find((p) => p.id === item.procedureId)
              return (
                <li key={item.procedureId} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3 text-[13px]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{proc?.name}</span>
                    <span className="text-xs text-muted-foreground">{formatINR(proc?.price ?? 0)} each</span>
                  </span>
                  <NumberInput size="xs" className="w-28" aria-label={`Sessions of ${proc?.name}`} suffix={item.sessions === 1 ? " session" : " sessions"} min={1} max={50} allowDecimal={false} allowNegative={false} value={item.sessions} onChange={(v) => setItems(items.map((x) => (x === item ? { ...x, sessions: Math.min(50, Math.max(1, Number(v) || 1)) } : x)))} />
                  <span className="w-20 text-right tabular-nums max-sm:hidden">{formatINR((proc?.price ?? 0) * item.sessions)}</span>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${proc?.name}`} onClick={() => setItems(items.filter((x) => x !== item))}>
                    <Trash2 />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
        <Select size="sm" aria-label="Add a treatment" leftSection={<Plus className="size-4" />} placeholder={items.length ? "Add another treatment…" : "Choose a treatment…"} searchable value={null} nothingFoundMessage="Nothing found" data={procedures.filter((p) => p.active && !items.some((i) => i.procedureId === p.id)).map((p) => ({ value: p.id, label: `${p.name} · ${formatINR(p.price)}` }))} onChange={(v) => v && setItems([...items, { procedureId: v, sessions: 1 }])} comboboxProps={inDialog} />
      </section>
      <div className="grid gap-3 sm:grid-cols-3">
        <NumberInput label="Package price before tax" required {...rupees} disabled={!items.length} value={typed ?? separate} onChange={setTyped} />
        <NumberInput label="Discount" suffix="%" min={0} max={99} clampBehavior="strict" decimalScale={1} allowNegative={false} hideControls disabled={!items.length} value={off} onChange={(v) => Number(v) !== off && setTyped(Math.round(separate * (1 - (Number(v) || 0) / 100)))} />
        <Select label="Valid for" allowDeselect={false} data={VALID_MONTHS} value={months} onChange={(v) => v && setMonths(v)} comboboxProps={inDialog} />
      </div>
      <dl className="flex items-center justify-between gap-3 rounded-xl bg-linear-to-br from-primary to-sidebar px-4 py-2.5 text-white">
        <div>
          <dt className="text-sm font-semibold">Patient pays</dt>
          <dd className="text-xs text-white/75">
            {formatINR(price)} + {tax ? `${formatINR(tax)} GST` : "no tax"}
            {price < separate ? ` · saves ${formatINR(separate - price)}` : price > separate ? ` · ${formatINR(price - separate)} more than separately` : ""}
          </dd>
        </div>
        <dd className="text-xl font-semibold tabular-nums">{formatINR(price + tax)}</dd>
      </dl>
      <MultiSelect label="Sold at" placeholder={branchIds.length ? "" : "Every branch"} clearable data={branchList.map((b) => ({ value: b.id, label: b.name }))} value={branchIds} onChange={setBranchIds} comboboxProps={inDialog} />
      <Textarea label="Notes" placeholder="e.g. One session every 4 weeks" autosize minRows={2} maxRows={4} maxLength={300} value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
    </FormDialog>
  )
}
