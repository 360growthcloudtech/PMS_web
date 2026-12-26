"use client"

// One stock item in full, and what happened to the stock. Shared by inventory and pharmacy.
import { useMemo } from "react"
import dayjs from "dayjs"
import { PackageMinus, PackagePlus, Pencil } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { ItemIcon } from "@/components/modules/admin/item-icon"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { addDays, branchName, consumableUsage, inBranch, patientName, procedureName, TODAY } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import { availableStock, EXPIRY_DAYS, expiredStock, isExpired, stockState } from "@/lib/stock"
import type { InventoryItem, StockMove } from "@/lib/types"
import { cn } from "@/lib/utils"

export const SOON = addDays(TODAY, EXPIRY_DAYS)

/** "in 3 months", "12 days ago" */
export function fromToday(date: string) {
  const days = dayjs(date).diff(TODAY, "day")
  if (days === 0) return "today"
  const n = Math.abs(days)
  const text = n > 60 ? `${Math.round(n / 30)} months` : `${n} ${n === 1 ? "day" : "days"}`
  return days < 0 ? `${text} ago` : `in ${text}`
}

/** Enough to get back to three times the warning level. */
export const toOrder = (i: InventoryItem) => Math.max(1, i.reorderLevel * 3 - availableStock(i, TODAY))

export const useMoves = () => {
  const { branch } = useBranch()
  const { moves } = useClinicSetup()
  return useMemo(() => {
    const used = consumableUsage.map<StockMove>((u) => ({
      id: u.id,
      date: u.date,
      itemId: u.itemId,
      branchId: u.branchId,
      type: "Used in clinic",
      qty: -u.qty,
      batch: "",
      details: `${patientName(u.patientId)} · ${procedureName(u.procedureId)}`,
      byId: u.staffId,
    }))
    return inBranch([...moves, ...used], branch).sort((a, b) => b.date.localeCompare(a.date))
  }, [moves, branch])
}

export const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

export function ItemDetails({ item, moves, onClose, onEdit, onIn, onOut }: { item: InventoryItem; moves: StockMove[]; onClose: () => void; onEdit: () => void; onIn: () => void; onOut: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-xl">
        <header className="flex shrink-0 flex-wrap items-start gap-3 border-b py-4 pr-12 pl-5">
          <ItemIcon category={item.category} className="size-10" />
          <div className="min-w-0 flex-1 space-y-1">
            <DialogTitle className="font-semibold">{item.name}</DialogTitle>
            <DialogDescription className="text-xs">{[item.category, item.sku, item.manufacturer, branchName(item.branchId)].filter(Boolean).join(" · ")}</DialogDescription>
          </div>
          <StatusBadge status={stockState(item, TODAY)} />
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-[13px]">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
            {[
              ["Available", `${availableStock(item, TODAY)} ${item.unit}`],
              ["Expired", `${expiredStock(item, TODAY)} ${item.unit}`],
              ["Reorder level", item.reorderLevel],
              ["Purchase price", formatINR(item.unitCost)],
              ["Retail price", item.price ? `${formatINR(item.price)}${item.gst ? ` + ${item.gst}% GST` : ""}` : "Not sold"],
              ["Stock value", formatINR(item.batches.reduce((n, b) => n + b.qty * b.cost, 0))],
            ].map(([k, v]) => (
              <div key={k} className="bg-card px-3 py-2">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          {(item.drug || item.supplier) && (
            <p className="text-muted-foreground">
              {[item.drug?.form, item.drug?.strength, item.drug && (item.drug.prescribe ? "Prescribed by our doctors" : "Not prescribed here"), item.supplier && `Usually bought from ${item.supplier}`].filter(Boolean).join(" · ")}
              {item.drug?.instructions && <span className="block text-foreground">{item.drug.instructions}</span>}
            </p>
          )}
          <section>
            <h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">Batches</h3>
            <ul className="divide-y rounded-lg border">
              {item.batches.map((b) => (
                <li key={b.no + b.expiry} className="flex items-center gap-3 px-3 py-2">
                  <span className="flex-1 font-mono text-xs">{b.no || "–"}</span>
                  <span className={cn(isExpired(b, TODAY) ? "font-medium text-destructive" : b.expiry && b.expiry <= SOON && "font-medium text-amber-700 dark:text-amber-300")}>
                    {b.expiry ? `${isExpired(b, TODAY) ? "Expired" : "Expires"} ${formatDate(b.expiry)}` : "No expiry"}
                  </span>
                  <b className="w-20 text-right font-semibold tabular-nums">
                    {b.qty} {item.unit}
                  </b>
                </li>
              ))}
              {!item.batches.length && <li className="px-3 py-4 text-center text-muted-foreground">Nothing in stock.</li>}
            </ul>
          </section>
          <section>
            <h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">Latest movements</h3>
            <ul className="divide-y rounded-lg border">
              {moves.slice(0, 6).map((m, i) => (
                <li key={m.id || i} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    {m.type}
                    <span className="block truncate text-xs text-muted-foreground">{[formatDate(m.date), m.details].filter(Boolean).join(" · ")}</span>
                  </span>
                  <b className={cn("font-semibold tabular-nums", m.qty > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>{signed(m.qty)}</b>
                </li>
              ))}
              {!moves.length && <li className="px-3 py-4 text-center text-muted-foreground">No movements yet.</li>}
            </ul>
          </section>
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 rounded-b-xl border-t px-5 py-3">
          <Button variant="outline" className="mr-auto" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
          <Button variant="outline" disabled={!item.stock} onClick={onOut}>
            <PackageMinus /> Consume stock
          </Button>
          <Button onClick={onIn}>
            <PackagePlus /> Add stock
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
