"use client"

import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import dayjs from "dayjs"
import { ArrowRight, Boxes, CalendarClock, CalendarX2, CircleSlash, type LucideIcon, PackageMinus, PackagePlus, Pencil, Plus, ShoppingCart, TriangleAlert } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { inrFormatter } from "@/components/grid-cells"
import { ItemIcon } from "@/components/modules/admin/item-icon"
import { ItemDialog, StockInDialog, StockOutDialog } from "@/components/modules/admin/stock-dialogs"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tip } from "@/components/ui/tooltip"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { addDays, branchName, consumableUsage, inBranch, patientName, procedureName, TODAY } from "@/lib/data"
import { formatDate, formatINR, formatINRCompact } from "@/lib/format"
import { availableStock, EXPIRY_DAYS, expiredStock, isExpired, ITEM_TYPES, stockKey, stockState, typeOf, type ItemType } from "@/lib/stock"
import type { InventoryItem, StockMove } from "@/lib/types"
import { cn } from "@/lib/utils"

const SOON = addDays(TODAY, EXPIRY_DAYS)

const LEVELS = {
  All: { label: "All items", hint: "Every item, with the value of the stock at purchase price", icon: Boxes, tone: "bg-primary/10 text-primary", match: () => true },
  Low: { label: "Low stock", hint: "Available stock is at or below the reorder level", icon: TriangleAlert, tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400", match: (i: InventoryItem) => stockState(i, TODAY) === "Low stock" },
  Out: { label: "Out of stock", hint: "Nothing left to use or sell", icon: CircleSlash, tone: "bg-rose-500/10 text-rose-600 dark:text-rose-400", match: (i: InventoryItem) => stockState(i, TODAY) === "Out of stock" },
  Soon: { label: "Expiring soon", hint: `Some stock expires within ${EXPIRY_DAYS} days`, icon: CalendarClock, tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400", match: (i: InventoryItem) => i.batches.some((b) => b.expiry >= TODAY && b.expiry <= SOON) },
  Expired: { label: "Expired", hint: "Has expired stock to remove from the shelf", icon: CalendarX2, tone: "bg-violet-500/10 text-violet-600 dark:text-violet-400", match: (i: InventoryItem) => expiredStock(i, TODAY) > 0 },
} satisfies Record<string, { label: string; hint: string; icon: LucideIcon; tone: string; match: (i: InventoryItem) => boolean }>
type Level = keyof typeof LEVELS

/** Rows tall enough for two lines; headers only sort, the page has its own filters. */
const ITEM_GRID: GridOptions = {
  rowHeight: 52,
  headerHeight: 36,
  tooltipShowDelay: 300,
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 90, cellStyle: { lineHeight: "50px" } },
}

const TYPES = ["All", ...Object.keys(ITEM_TYPES)] as ("All" | ItemType)[]

function ItemName({ item }: { item?: InventoryItem }) {
  if (!item) return null
  return (
    <div className="flex h-full items-center gap-2.5">
      <ItemIcon category={item.category} />
      <div className="min-w-0 leading-tight">
        <div className="truncate font-medium">{item.name}</div>
        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {item.category}
          {item.sku && <span className="font-mono"> · {item.sku}</span>}
        </div>
      </div>
    </div>
  )
}
const ItemCell = ({ data }: ICellRendererParams<InventoryItem>) => <ItemName item={data} />
const itemText = (i?: InventoryItem) => (i ? `${i.name} ${i.sku} ${i.category} ${i.supplier} ${i.manufacturer ?? ""}` : "")

/** "in 3 months", "12 days ago" */
function fromToday(date: string) {
  const days = dayjs(date).diff(TODAY, "day")
  if (days === 0) return "today"
  const n = Math.abs(days)
  const text = n > 60 ? `${Math.round(n / 30)} months` : `${n} ${n === 1 ? "day" : "days"}`
  return days < 0 ? `${text} ago` : `in ${text}`
}

function ExpiryCell({ value }: ICellRendererParams<InventoryItem, string>) {
  if (!value) return <span className="text-muted-foreground">–</span>
  return (
    <div className="flex h-full flex-col justify-center leading-tight">
      <span>{formatDate(value)}</span>
      <span className={cn("mt-0.5 text-[11px]", value < TODAY ? "font-medium text-destructive" : value <= SOON ? "font-medium text-amber-700 dark:text-amber-300" : "text-muted-foreground")}>{fromToday(value)}</span>
    </div>
  )
}

/** Enough to get back to three times the warning level. */
const toOrder = (i: InventoryItem) => Math.max(1, i.reorderLevel * 3 - availableStock(i, TODAY))

/** Available stock, with a bar that is full at three times the reorder level. */
function StockCell({ data }: ICellRendererParams<InventoryItem>) {
  if (!data) return null
  const left = availableStock(data, TODAY)
  const state = stockState(data, TODAY)
  const full = data.reorderLevel ? Math.min(100, (left / (data.reorderLevel * 3)) * 100) : left ? 100 : 0
  return (
    <div className="flex h-full flex-col justify-center gap-1.5 leading-none">
      <div className="flex items-baseline justify-between gap-2">
        <span className="tabular-nums">
          <b className="text-sm leading-none font-semibold">{left}</b> <span className="text-xs text-muted-foreground">{data.unit}</span>
        </span>
        {state !== "In stock" && <span className={cn("text-[11px] font-semibold", state === "Low stock" ? "text-amber-700 dark:text-amber-300" : "text-rose-700 dark:text-rose-300")}>{state}</span>}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full rounded-full", state === "Low stock" ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${full}%` }} />
      </div>
    </div>
  )
}

const useMoves = () => {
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

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

function ItemDetails({ item, moves, onClose, onEdit, onIn, onOut }: { item: InventoryItem; moves: StockMove[]; onClose: () => void; onEdit: () => void; onIn: () => void; onOut: () => void }) {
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

const TAB = "flex min-h-0 flex-col"
const BESIDE_TABS = "xl:pl-64"

export function InventoryModule() {
  const { branch } = useBranch()
  const { inventory } = useClinicSetup()
  const moves = useMoves()
  const [view, setView] = useState("stock")
  const [level, setLevel] = useState<Level>("All")
  const [type, setType] = useState<"All" | ItemType>("All")
  const [dialog, setDialog] = useState<{ kind: "item" | "in" | "out" | "details"; key?: string } | null>(null)

  const items = useMemo(() => inBranch(inventory, branch), [inventory, branch])
  const ofType = useMemo(() => items.filter((i) => type === "All" || typeOf(i.category) === type), [items, type])
  const shown = useMemo(() => ofType.filter(LEVELS[level].match), [ofType, level])
  const orders = useMemo(() => items.filter((i) => stockState(i, TODAY) !== "In stock").sort((a, b) => a.supplier.localeCompare(b.supplier) || a.name.localeCompare(b.name)), [items])
  const value = items.reduce((s, i) => s + i.batches.reduce((n, b) => n + b.qty * b.cost, 0), 0)
  const selected = items.find((i) => stockKey(i) === dialog?.key)
  const close = () => setDialog(null)

  const itemCols = useMemo<ColDef<InventoryItem>[]>(
    () => [
      { field: "name", headerName: "Item", minWidth: 250, flex: 1.6, pinned: "left", cellRenderer: ItemCell, getQuickFilterText: (p) => itemText(p.data), sort: "asc" },
      { field: "sku", headerName: "Item code", hide: true, context: { exportHidden: true } },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all", minWidth: 140 },
      { headerName: "Type", valueGetter: (p) => p.data && typeOf(p.data.category), minWidth: 95 },
      { headerName: "Available stock", valueGetter: (p) => p.data && availableStock(p.data, TODAY), cellRenderer: StockCell, minWidth: 175, flex: 1.4, headerTooltip: "Stock you can still use or sell. Expired stock is not counted." },
      { field: "stock", headerName: "Total stock", headerTooltip: "Everything on the shelf, expired stock included.", minWidth: 100 },
      {
        headerName: "Expired",
        valueGetter: (p) => p.data && expiredStock(p.data, TODAY),
        minWidth: 90,
        cellRenderer: ({ value }: ICellRendererParams) => (value ? <span className="inline-flex h-5 items-center rounded-full bg-rose-500/10 px-2 align-middle text-xs leading-none font-semibold text-rose-700 dark:text-rose-300">{value}</span> : <span className="text-muted-foreground">–</span>),
      },
      { field: "reorderLevel", headerName: "Reorder level", headerTooltip: "When available stock falls to this, the item moves to the To order tab.", minWidth: 115 },
      { field: "expiry", headerName: "Nearest expiry", minWidth: 125, cellRenderer: ExpiryCell },
      { field: "price", headerName: "Retail price", valueFormatter: (p) => (p.value ? formatINR(p.value) : "–"), minWidth: 105, cellClass: "font-medium" },
      { field: "supplier", minWidth: 140, hide: branch === "all", context: { exportHidden: true } },
      {
        colId: "view",
        headerName: "",
        pinned: "right",
        width: 96,
        minWidth: 96,
        flex: 0,
        sortable: false,
        filter: false,
        resizable: false,
        cellRenderer: ({ data }: ICellRendererParams<InventoryItem>) =>
          data && (
            <div className="flex h-full items-center gap-1.5">
              <Button variant="ghost" size="icon-sm" className="bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground" title="Add stock: enter new stock that came in" aria-label={`Add stock of ${data.name}`} onClick={() => setDialog({ kind: "in", key: stockKey(data) })}>
                <PackagePlus />
              </Button>
              {/* Not `disabled`: then the tip could not say why. */}
              <Button variant="ghost" size="icon-sm" className={cn("bg-muted", !data.stock && "cursor-not-allowed opacity-50")} title={data.stock ? "Consume stock: sold, used, expired or damaged" : "Nothing in stock to consume"} aria-label={`Consume stock of ${data.name}`} aria-disabled={!data.stock} onClick={() => data.stock && setDialog({ kind: "out", key: stockKey(data) })}>
                <PackageMinus />
              </Button>
            </div>
          ),
      },
    ],
    [branch]
  )
  const orderCols = useMemo<ColDef<InventoryItem>[]>(
    () => [
      { field: "supplier", minWidth: 150 },
      { field: "name", headerName: "Item", minWidth: 250, flex: 1.6, pinned: "left", cellRenderer: ItemCell, getQuickFilterText: (p) => itemText(p.data) },
      { headerName: "Available stock", valueGetter: (p) => p.data && availableStock(p.data, TODAY), cellRenderer: StockCell, minWidth: 175, flex: 1.4, headerTooltip: "Stock you can still use or sell. Expired stock is not counted." },
      { headerName: "Order", headerTooltip: "Enough to reach three times the reorder level.", valueGetter: (p) => p.data && toOrder(p.data), valueFormatter: (p) => `${p.value} ${p.data?.unit ?? ""}`, cellClass: "font-semibold" },
      { headerName: "About", headerTooltip: "Estimated cost, at the last purchase price.", valueGetter: (p) => p.data && toOrder(p.data) * p.data.unitCost, valueFormatter: inrFormatter },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
    ],
    [branch]
  )
  const openDetails = (i: InventoryItem) => setDialog({ kind: "details", key: stockKey(i) })

  const big = "group flex h-13 items-center gap-2.5 rounded-2xl py-2 pr-4 pl-2 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px"

  return (
    <>
      {/* On a desktop the page is exactly one screen: only the table's rows scroll. */}
      <div className="flex min-w-0 flex-col gap-3 md:-my-2 lg:h-[calc(100dvh-6.5rem)] lg:min-h-[440px]">
        <h1 className="sr-only">Inventory</h1>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <div role="group" aria-label="Stock level" className="grid flex-1 grid-cols-2 gap-1 rounded-2xl border bg-card p-1 shadow-xs max-xl:basis-full sm:grid-cols-5">
            {(Object.keys(LEVELS) as Level[]).map((l) => {
              const { label, hint, icon: Icon, tone, match } = LEVELS[l]
              const on = level === l && view === "stock"
              return (
                <Tip key={l} label={hint} side="bottom">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setView("stock")
                    setLevel(l)
                  }}
                  className={cn("flex h-11 min-w-0 items-center gap-2 rounded-xl px-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50", on && "bg-primary/10 ring-1 ring-primary/40 hover:bg-primary/10")}
                >
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", tone)}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base leading-tight font-semibold tabular-nums">
                      {ofType.filter(match).length}
                      {l === "All" && <span className="ml-1.5 text-xs font-medium text-muted-foreground">{formatINRCompact(value)}</span>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{label}</span>
                  </span>
                </button>
                </Tip>
              )
            })}
          </div>
          <button type="button" onClick={() => setDialog({ kind: "item" })} className={cn(big, "border bg-card shadow-xs hover:border-primary/40 hover:shadow-md")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Plus className="size-[18px]" />
            </span>
            <span className="text-sm font-semibold">New item</span>
          </button>
          <button type="button" onClick={() => setDialog({ kind: "out" })} className={cn(big, "border bg-card shadow-xs hover:border-primary/40 hover:shadow-md")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sidebar text-white">
              <PackageMinus className="size-[18px]" />
            </span>
            <span className="text-sm font-semibold">Consume stock</span>
          </button>
          <button type="button" onClick={() => setDialog({ kind: "in" })} className={cn(big, "bg-linear-to-br from-primary to-sidebar text-white shadow-sm hover:shadow-lg hover:shadow-primary/25")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-chart-3 text-slate-900 transition-transform duration-300 group-hover:scale-105">
              <PackagePlus className="size-[18px]" />
            </span>
            <span className="text-sm font-semibold">Add stock</span>
            <ArrowRight className="size-4 text-white/75 transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </div>
        {items.length ? (
          <Tabs value={view} onValueChange={setView} className="relative min-h-0 flex-1 gap-3">
            {/* On wide screens the tabs share a row with the table's search box. */}
            <TabsList className="h-8! max-sm:w-full xl:absolute xl:top-0 xl:left-0 xl:w-60">
              <TabsTrigger value="stock" className="text-[13px]!">
                <Boxes className="max-sm:hidden" /> Stock
              </TabsTrigger>
              <TabsTrigger value="order" className="text-[13px]!">
                <ShoppingCart className="max-sm:hidden" /> To order
                {!!orders.length && <span className="rounded-full bg-amber-500/20 px-1.5 text-[11px] leading-4 font-semibold text-amber-800 tabular-nums dark:text-amber-200">{orders.length}</span>}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="stock" className={TAB}>
              <DataGrid
                fill
                toolbarClassName={BESIDE_TABS}
                gridOptions={ITEM_GRID}
                rowData={shown}
                columnDefs={itemCols}
                exportName="inventory"
                searchPlaceholder="Search item, code, supplier…"
                onRowClicked={openDetails}
                toolbar={
                  <div role="group" aria-label="Type" className="flex rounded-lg border bg-card p-0.5">
                    {TYPES.map((t) => (
                      <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className={cn("h-[26px] rounded-md px-2.5 text-[13px]! text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", type === t && "bg-primary font-medium text-primary-foreground hover:text-primary-foreground")}>
                        {t}
                      </button>
                    ))}
                  </div>
                }
              />
            </TabsContent>
            <TabsContent value="order" className={TAB}>
              <DataGrid fill toolbarClassName={BESIDE_TABS} gridOptions={ITEM_GRID} rowData={orders} columnDefs={orderCols} exportName="to-order" searchPlaceholder="Search item or supplier…" onRowClicked={openDetails} />
            </TabsContent>
          </Tabs>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card/50 px-6 py-16 text-center">
            <Boxes className="size-10 text-primary/50" aria-hidden />
            <div>
              <p className="font-semibold">No items in this branch yet</p>
              <p className="text-sm text-muted-foreground">Add the drugs, supplies and equipment you keep, then enter the stock.</p>
            </div>
            <Button onClick={() => setDialog({ kind: "item" })}>
              <Plus /> Add your first item
            </Button>
          </div>
        )}
      </div>

      {dialog?.kind === "details" && selected && (
        <ItemDetails item={selected} moves={moves.filter((m) => m.itemId === selected.id && m.branchId === selected.branchId)} onClose={close} onEdit={() => setDialog({ kind: "item", key: dialog.key })} onIn={() => setDialog({ kind: "in", key: dialog.key })} onOut={() => setDialog({ kind: "out", key: dialog.key })} />
      )}
      {dialog?.kind === "item" && <ItemDialog item={selected} onClose={close} onSaved={(i, addStock) => setDialog(addStock ? { kind: "in", key: stockKey(i) } : null)} />}
      {dialog?.kind === "in" && <StockInDialog item={selected} onClose={close} />}
      {dialog?.kind === "out" && <StockOutDialog item={selected} onClose={close} />}
    </>
  )
}
