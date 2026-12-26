"use client"

import { useState } from "react"
import { NumberInput, Select } from "@mantine/core"
import { HandCoins, Pill, Trash2, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { createInvoice } from "@/components/use-clinic-records"
import { stockOut, useClinicSetup } from "@/components/use-clinic-setup"
import { usePatients } from "@/components/use-patients"
import { recordGiven } from "@/components/use-pharmacy"
import { branchName, isSeveral, oneBranchOf, staff, staffName, TODAY } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import { type Given, goodBatches, itemFor, suggestedQty, type WaitingRx } from "@/lib/pharmacy"
import { availableStock, stockKey, takeStock } from "@/lib/stock"
import type { InventoryItem, PaymentMode, Prescription } from "@/lib/types"
import { cn } from "@/lib/utils"

const PAY = ["UPI", "Card", "Cash", "Pay later"] as const

interface Line {
  /** As prescribed, or the item's own name on a counter sale. */
  name: string
  item?: InventoryItem
  how?: Prescription["medicines"][number]
  on: boolean
  qty: number
}

/** Gives a prescription's medicines, or sells over the counter: takes the stock out and makes the bill. */
export function GiveDialog({ waiting, onClose, onPrint }: { /** Without one this is a counter sale. */ waiting?: WaitingRx; onClose: () => void; /** Prints the dosage labels. */ onPrint: (given: Given) => void }) {
  const { inventory } = useClinicSetup()
  const { branch } = useBranch()
  const patients = usePatients()
  const [patientId, setPatientId] = useState(waiting?.rx.patientId ?? null)
  const patient = patients.find((p) => p.id === patientId)
  const placeOf = (home?: string) => waiting?.branchId ?? (isSeveral(branch) ? (home ?? oneBranchOf(branch)) : oneBranchOf(branch))
  const branchId = placeOf(patient?.branchId)
  const shelf = inventory.filter((i) => i.branchId === branchId)
  const [lines, setLines] = useState<Line[]>(() =>
    (waiting?.medicines ?? []).map((how) => {
      const item = itemFor(how.name, shelf)
      const left = item ? availableStock(item, TODAY) : 0
      return { name: how.name, how, item, on: left > 0, qty: Math.min(left, suggestedQty(how, item?.unit ?? "")) || 1 }
    })
  )
  const [pay, setPay] = useState<(typeof PAY)[number]>("UPI")
  const [keepRest, setKeepRest] = useState(true)

  const change = (name: string, patch: Partial<Line>) => setLines(lines.map((l) => (l.name === name ? { ...l, ...patch } : l)))
  const giving = lines.flatMap((l) => (l.on && l.item ? [{ ...l, item: l.item }] : []))
  const rest = waiting ? lines.filter((l) => !l.on).map((l) => l.name) : []
  const subtotal = giving.reduce((n, l) => n + l.qty * l.item.price, 0)
  const gstAmount = Math.round(giving.reduce((n, l) => n + (l.qty * l.item.price * (l.item.gst ?? 0)) / 100, 0))
  const total = subtotal + gstAmount
  const tooMany = giving.find((l) => l.qty > availableStock(l.item, TODAY))
  const closing = !!waiting && !giving.length && !keepRest
  const problem = !patient ? "Choose the patient" : tooMany ? `Only ${availableStock(tooMany.item, TODAY)} ${tooMany.item.unit} of ${tooMany.item.name} left` : !giving.length && !closing ? (waiting ? "Tick a medicine to give" : "Add a medicine") : ""

  const save = () => {
    if (!patient) return
    const entry = { rxId: waiting?.rx.id, patientId: patient.id, branchId, later: keepRest ? rest : [] }
    if (closing) {
      recordGiven({ ...entry, lines: [] })
      toast.success(`${patient.name}'s prescription closed`, { description: "Nothing was given" })
      return onClose()
    }
    const paid = pay === "Pay later" ? 0 : total
    const mode: PaymentMode = pay === "Pay later" ? "UPI" : pay
    const doctorId = waiting?.rx.doctorId ?? staff.find((s) => s.role === "doctor" && s.branchId === branchId)?.id ?? ""
    const invoice = createInvoice(
      { patientId: patient.id, branchId, doctorId, items: giving.map((l) => ({ description: l.item.name, category: "Product", qty: l.qty, rate: l.item.price, gst: l.item.gst ?? 0 })), subtotal, discount: 0, gstAmount, loyaltyRedeemed: 0, total, paid, mode },
      []
    )
    const given = giving.map((l) => {
      const from = goodBatches(l.item)
      const { batch } = takeStock(l.item, from, l.qty)
      stockOut(stockKey(l.item), from, l.qty, "Sold", `${patient.name} · ${invoice.number}`)
      return { name: l.item.name, qty: l.qty, unit: l.item.unit, batch }
    })
    const saved = recordGiven({ ...entry, lines: given, billNumber: invoice.number })
    toast.success(`${given.length} ${given.length === 1 ? "medicine" : "medicines"} given to ${patient.name}`, { description: `Bill ${invoice.number} · ${formatINR(total)} ${paid ? "received" : "due"}. Stock updated.`, action: { label: "Print labels", onClick: () => onPrint(saved) } })
    onClose()
  }

  const allergy = patient && !/^(none|no known|nil|-|—)/i.test(patient.allergies) ? patient.allergies : ""
  return (
    <FormDialog
      icon={waiting ? Pill : HandCoins}
      title={waiting ? `Give medicines to ${patient?.name ?? "patient"}` : "Counter sale"}
      description={waiting ? `${staffName(waiting.rx.doctorId)} · ${waiting.rx.diagnosis} · ${formatDate(waiting.rx.date)}` : "Sell medicines without a prescription"}
      problem={problem}
      submit={closing ? "Close without giving" : pay === "Pay later" || !total ? "Give medicines" : `Collect ${formatINR(total)} & give`}
      onSubmit={save}
      onClose={onClose}
    >
      {!waiting && (
        <Select
          label="Patient"
          required
          searchable
          limit={30}
          placeholder="Name or phone number"
          nothingFoundMessage="No patient found"
          data={patients.map((p) => ({ value: p.id, label: `${p.name} · ${p.phone}` }))}
          value={patientId}
          onChange={(id) => {
            // Each branch has its own shelf.
            if (placeOf(patients.find((p) => p.id === id)?.branchId) !== branchId) setLines([])
            setPatientId(id)
          }}
          comboboxProps={inDialog}
        />
      )}
      {allergy && (
        <p className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[13px] text-rose-800 dark:text-rose-300">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span>
            <b className="font-semibold">Allergy:</b> {allergy}
          </span>
        </p>
      )}
      <section className="space-y-1.5">
        <h3 className="text-xs font-medium text-muted-foreground">From the shelf at {branchName(branchId)}</h3>
        <ul className="divide-y rounded-lg border bg-card">
          {lines.map((l) => {
            const left = l.item ? availableStock(l.item, TODAY) : 0
            const batch = l.item && goodBatches(l.item)[0]
            return (
              <li key={l.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
                {waiting && <Checkbox aria-label={`Give ${l.name}`} disabled={!left} checked={l.on} onCheckedChange={(v) => change(l.name, { on: v === true })} />}
                <div className={cn("min-w-48 flex-1 leading-snug", !l.on && "opacity-60")}>
                  <p className="text-[13px] font-medium">{l.name}</p>
                  {l.how && <p className="text-xs text-muted-foreground">{[l.how.dosage, l.how.frequency, l.how.duration].filter(Boolean).join(" · ")}</p>}
                  <p className={cn("text-xs", left ? "text-muted-foreground" : "font-medium text-rose-700 dark:text-rose-400")}>
                    {!l.item ? "Not kept at this branch" : !left ? "Out of stock" : `${left} ${l.item.unit} left${batch?.no ? ` · batch ${batch.no}` : ""}${batch?.expiry ? ` · expires ${formatDate(batch.expiry)}` : ""}`}
                  </p>
                </div>
                {l.on && l.item && (
                  <>
                    <NumberInput size="xs" className="w-18" aria-label={`Quantity of ${l.name}`} min={1} max={left} clampBehavior="strict" allowDecimal={false} allowNegative={false} value={l.qty} onChange={(v) => change(l.name, { qty: Math.max(1, Number(v) || 1) })} />
                    <span className="w-18 text-right text-[13px] font-medium tabular-nums">{formatINR(l.qty * l.item.price)}</span>
                  </>
                )}
                {!waiting && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${l.name}`} onClick={() => setLines(lines.filter((x) => x !== l))}>
                    <Trash2 />
                  </Button>
                )}
              </li>
            )
          })}
          {!waiting && (
            <li className="p-2">
              <Select
                size="xs"
                aria-label="Add a medicine"
                placeholder="Add a medicine…"
                searchable
                value={null}
                nothingFoundMessage="Nothing in stock with this name"
                data={shelf.filter((i) => i.price > 0 && availableStock(i, TODAY) > 0 && !lines.some((l) => l.name === i.name)).map((i) => ({ value: stockKey(i), label: `${i.name} · ${formatINR(i.price)} · ${availableStock(i, TODAY)} ${i.unit} left` }))}
                onChange={(key) => {
                  const item = shelf.find((i) => stockKey(i) === key)
                  if (item) setLines([...lines, { name: item.name, item, on: true, qty: 1 }])
                }}
                comboboxProps={inDialog}
              />
            </li>
          )}
        </ul>
      </section>
      {rest.length > 0 && (
        <label className="flex cursor-pointer items-start gap-2.5 text-[13px]">
          <Checkbox className="mt-0.5" checked={keepRest} onCheckedChange={(v) => setKeepRest(v === true)} />
          <span>
            Keep the rest on the waiting list
            <span className="block text-xs text-muted-foreground">Not given now: {rest.join(", ")}</span>
          </span>
        </label>
      )}
      {giving.length > 0 && (
        <section className="flex flex-wrap items-end justify-between gap-4 rounded-lg border bg-muted/40 p-3">
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Payment</p>
            <div role="group" aria-label="Payment" className="flex overflow-hidden rounded-lg border bg-card">
              {PAY.map((p) => (
                <button key={p} type="button" aria-pressed={pay === p} onClick={() => setPay(p)} className={cn("h-8 border-r px-3 text-[13px]! outline-none last:border-r-0 hover:bg-muted focus-visible:bg-muted", pay === p && "bg-primary text-primary-foreground hover:bg-primary focus-visible:bg-primary/85")}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <p className="text-right tabular-nums">
            <span className="block text-xs text-muted-foreground">
              {formatINR(subtotal)} + {formatINR(gstAmount)} GST
            </span>
            <span className="block text-xl font-semibold">{formatINR(total)}</span>
          </p>
        </section>
      )}
    </FormDialog>
  )
}
