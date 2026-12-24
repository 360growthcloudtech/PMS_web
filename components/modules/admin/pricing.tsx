"use client"

import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { NumberInput, Select, Textarea } from "@mantine/core"
import { Droplets, Heart, LayoutGrid, Pencil, Pill, Plus, Scissors, Shapes, Sparkles, Tag, Tags, X, Zap } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { inrFormatter } from "@/components/grid-cells"
import { ItemIcon } from "@/components/modules/admin/item-icon"
import { ProcedureDialog } from "@/components/modules/admin/procedure-dialog"
import { ItemDialog } from "@/components/modules/admin/stock-dialogs"
import { TotalCost } from "@/components/modules/admin/total-cost"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { saveItem, saveProcedure, useClinicSetup } from "@/components/use-clinic-setup"
import { BigButton, OneScreen, StatStrip, TONES, type Stat } from "@/components/workbench"
import { categoriesOf } from "@/lib/categories"
import { branchName, inBranch } from "@/lib/data"
import { stockKey } from "@/lib/stock"
import { TAX_RATES, withTax } from "@/lib/tax"
import type { InventoryItem, Procedure } from "@/lib/types"
import { cn } from "@/lib/utils"

type Look = Pick<Stat<string>, "icon" | "tone">
const KINDS: Record<string, Look> = {
  Hair: { icon: Scissors, tone: "violet" },
  Aesthetic: { icon: Sparkles, tone: "rose" },
  Skin: { icon: Droplets, tone: "sky" },
  Laser: { icon: Zap, tone: "amber" },
  Wellness: { icon: Heart, tone: "emerald" },
}
/** Categories the clinic typed in itself. */
const OWN_KIND: Look = { icon: Tag, tone: "teal" }
const lookOf = (category: string) => KINDS[category] ?? OWN_KIND

/** Categories with a tile of their own; with more than this, the biggest keep theirs and the rest go under More. */
const MAX_TILES = 5
type Group = "all" | "products" | "more" | `in:${string}`

type Compare = "max" | "min" | "is" | "between"
const COMPARE: { value: Compare; label: string }[] = [
  { value: "max", label: "≤ Up to" },
  { value: "min", label: "≥ At least" },
  { value: "is", label: "= Exactly" },
  { value: "between", label: "↔ Between" },
]
interface PriceRule {
  compare: Compare
  from: number | string
  to: number | string
}
const NO_PRICE: PriceRule = { compare: "max", from: "", to: "" }

/** An empty amount does not filter. */
function priceMatches(price: number, { compare, from, to }: PriceRule) {
  if (compare === "between") {
    const ends = [from === "" ? 0 : Number(from), to === "" ? Infinity : Number(to)].sort((a, b) => a - b)
    return price >= ends[0] && price <= ends[1]
  }
  if (from === "") return true
  return compare === "max" ? price <= Number(from) : compare === "min" ? price >= Number(from) : price === Number(from)
}

const TIMES: Record<string, { label: string; match: (minutes: number) => boolean }> = {
  short: { label: "Up to 30 min", match: (m) => m <= 30 },
  hour: { label: "31 to 60 min", match: (m) => m > 30 && m <= 60 },
  long: { label: "Over 1 hour", match: (m) => m > 60 },
}
const TIME_OPTIONS = Object.entries(TIMES).map(([value, { label }]) => ({ value, label }))

function PriceFilter({ value, onChange }: { value: PriceRule; onChange: (v: PriceRule) => void }) {
  const amount = (key: "from" | "to", label: string) => (
    <NumberInput size="xs" className="w-24" aria-label={label} placeholder={label} prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls value={value[key]} onChange={(v) => onChange({ ...value, [key]: v })} />
  )
  return (
    <div role="group" aria-label="Price before tax" className="flex items-center gap-1">
      <Select size="xs" className="w-30" aria-label="Compare price" allowDeselect={false} data={COMPARE} value={value.compare} onChange={(v) => v && onChange({ ...value, compare: v as Compare })} />
      {amount("from", value.compare === "between" ? "From" : "Price")}
      {value.compare === "between" && amount("to", "To")}
    </div>
  )
}

const GRID: GridOptions = {
  rowHeight: 52,
  headerHeight: 36,
  tooltipShowDelay: 300,
  singleClickEdit: true,
  stopEditingWhenCellsLoseFocus: true,
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 90, cellStyle: { lineHeight: "50px" } },
}
const PROCEDURE_GRID: GridOptions<Procedure> = { ...GRID, getRowId: (p) => p.data.id }
const PRODUCT_GRID: GridOptions<InventoryItem> = { ...GRID, getRowId: (p) => stockKey(p.data) }

const taxText = (gst?: number) => (gst == null ? "Not set" : gst ? `${gst}%` : "No tax")

function TwoLines({ icon, name, sub }: { icon: React.ReactNode; name: string; sub: string }) {
  return (
    <div className="flex h-full items-center gap-2.5">
      {icon}
      <div className="min-w-0 leading-tight">
        <div className="truncate font-medium">{name}</div>
        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{sub}</div>
      </div>
    </div>
  )
}

function ProcedureCell({ data }: ICellRendererParams<Procedure>) {
  if (!data) return null
  const { icon: Icon, tone } = lookOf(data.category)
  return (
    <TwoLines
      icon={
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", TONES[tone])}>
          <Icon className="size-4" />
        </span>
      }
      name={data.name}
      sub={`${data.category} · ${data.duration} min`}
    />
  )
}
const ProductCell = ({ data }: ICellRendererParams<InventoryItem>) => data && <TwoLines icon={<ItemIcon category={data.category} />} name={data.name} sub={`${data.category} · per ${data.unit}`} />

function ActiveCell({ data }: ICellRendererParams<Procedure>) {
  if (!data) return null
  return (
    <div className="flex h-full items-center">
      <Switch
        size="sm"
        checked={data.active}
        aria-label={`${data.name} can be booked`}
        onCheckedChange={(active) => {
          saveProcedure({ ...data, active })
          toast.success(`${data.name} ${active ? "can be booked again" : "is hidden from booking"}`)
        }}
      />
    </div>
  )
}

function ProductPriceDialog({ item, onClose }: { item: InventoryItem; onClose: () => void }) {
  const [price, setPrice] = useState<number | string>(item.price)
  const [gst, setGst] = useState(item.gst == null ? null : String(item.gst))
  const [notes, setNotes] = useState(item.notes ?? "")
  return (
    <FormDialog
      className="sm:max-w-lg"
      icon={Tags}
      title={item.name}
      description={`Selling price per ${item.unit} · ${branchName(item.branchId)}`}
      problem={!Number(price) ? "Enter the price" : gst == null ? "Choose the tax" : ""}
      submit="Save price"
      onClose={onClose}
      onSubmit={() => {
        saveItem({ ...item, price: Number(price), gst: Number(gst), notes: notes.trim() || undefined })
        toast.success("Price saved", { description: item.name })
        onClose()
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberInput label="Price before tax" required prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls value={price} onChange={setPrice} />
        <Select label="Tax" required placeholder="Choose the tax" allowDeselect={false} data={TAX_RATES} value={gst} onChange={setGst} comboboxProps={inDialog} />
      </div>
      <TotalCost price={Number(price) || 0} gst={Number(gst ?? 0)} />
      <Textarea label="Notes" placeholder="e.g. Suits oily skin" autosize minRows={2} maxRows={5} maxLength={500} value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
    </FormDialog>
  )
}

/** Typed straight into the cell; anything that is not a price is ignored. */
const editablePrice = <T extends { name: string; price: number }>(save: (row: T) => void): ColDef<T> => ({
  headerName: "Price",
  headerTooltip: "Before tax. Click a price to change it.",
  editable: true,
  cellEditor: "agNumberCellEditor",
  cellEditorParams: { min: 1, precision: 0 },
  valueFormatter: inrFormatter,
  valueSetter: ({ data, newValue }) => {
    const price = Number(newValue)
    if (!(price >= 1) || price === data.price) return false
    save({ ...data, price })
    toast.success("Price saved", { description: data.name })
    return false
  },
  minWidth: 105,
})

const editColumn = <T extends { name: string }>(open: (row: T) => void): ColDef<T> => ({
  colId: "view",
  headerName: "",
  pinned: "right",
  width: 56,
  minWidth: 56,
  flex: 0,
  sortable: false,
  resizable: false,
  cellRenderer: ({ data }: ICellRendererParams<T>) =>
    data && (
      <div className="flex h-full items-center">
        <Button variant="ghost" size="icon-sm" className="bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground" title="Edit price, tax and notes" aria-label={`Edit ${data.name}`} onClick={() => open(data)}>
          <Pencil />
        </Button>
      </div>
    ),
})

export function PricingModule() {
  const { branch } = useBranch()
  const { procedures, inventory } = useClinicSetup()
  const [group, setGroup] = useState<Group>("all")
  const [dialog, setDialog] = useState<{ treatment?: Procedure; product?: InventoryItem; add?: "treatment" | "product" } | null>(null)
  const close = () => setDialog(null)

  const [price, setPrice] = useState(NO_PRICE)
  const [time, setTime] = useState<string | null>(null)
  const [tax, setTax] = useState<string | null>(null)

  // Biggest first, but in the usual order while they all fit.
  const categories = useMemo<Stat<Group>[]>(() => {
    const all = categoriesOf(procedures).map((c) => ({ ...lookOf(c), id: `in:${c}` as Group, label: c, hint: `${c} treatments`, value: procedures.filter((p) => p.category === c).length }))
    return all.length > MAX_TILES ? all.sort((a, b) => b.value - a.value) : all
  }, [procedures])
  const crowded = categories.length > MAX_TILES
  const rest = crowded ? categories.slice(MAX_TILES - 1) : []
  // The last treatment of a category may just have moved to another one.
  const shown = group.startsWith("in:") && !categories.some((c) => c.id === group) ? "all" : group
  const isProducts = shown === "products"

  const products = useMemo(() => inBranch(inventory, branch).filter((i) => i.price > 0), [inventory, branch])
  const productRows = useMemo(() => products.filter((i) => priceMatches(i.price, price) && (!tax || String(i.gst ?? "none") === tax)), [products, price, tax])
  const treatments = useMemo(() => procedures.filter((p) => (shown === "all" || shown === `in:${p.category}`) && priceMatches(p.price, price) && (!time || TIMES[time].match(p.duration))), [procedures, shown, price, time])
  const filtered = price.from !== "" || (price.compare === "between" && price.to !== "") || !!(isProducts ? tax : time)

  const treatmentCols = useMemo<ColDef<Procedure>[]>(
    () => [
      { field: "name", headerName: "Treatment", minWidth: 260, flex: 1.8, pinned: "left", cellRenderer: ProcedureCell, getQuickFilterText: (p) => `${p.data.name} ${p.data.category} ${p.data.notes ?? ""}` },
      { field: "price", ...editablePrice<Procedure>(saveProcedure) },
      { field: "gst", headerName: "Tax", valueFormatter: (p) => taxText(p.value), minWidth: 80 },
      { headerName: "Total with tax", valueGetter: (p) => p.data && withTax(p.data.price, p.data.gst), valueFormatter: inrFormatter, cellClass: "font-semibold", minWidth: 120 },
      { field: "notes", flex: 1.8, minWidth: 180, sortable: false, valueFormatter: (p) => p.value || "–", tooltipField: "notes" },
      { field: "active", headerName: "Bookable", cellRenderer: ActiveCell, minWidth: 95, headerTooltip: "Switch off to hide it from booking" },
      editColumn<Procedure>((treatment) => setDialog({ treatment })),
    ],
    []
  )
  const productCols = useMemo<ColDef<InventoryItem>[]>(
    () => [
      { field: "name", headerName: "Product", minWidth: 260, flex: 1.8, pinned: "left", cellRenderer: ProductCell, getQuickFilterText: (p) => `${p.data.name} ${p.data.category} ${p.data.notes ?? ""}` },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all", minWidth: 130 },
      { field: "price", ...editablePrice<InventoryItem>(saveItem) },
      { field: "gst", headerName: "Tax", valueFormatter: (p) => taxText(p.value), minWidth: 85 },
      { headerName: "Total with tax", valueGetter: (p) => (p.data?.gst == null ? undefined : withTax(p.data.price, p.data.gst)), valueFormatter: (p) => (p.value == null ? "–" : inrFormatter(p)), cellClass: "font-semibold", minWidth: 120 },
      { field: "notes", flex: 1.6, minWidth: 160, sortable: false, valueFormatter: (p) => p.value || "–", tooltipField: "notes" },
      editColumn<InventoryItem>((product) => setDialog({ product })),
    ],
    [branch]
  )

  const stats: Stat<Group>[] = [
    { id: "all", label: "Treatments", hint: "Everything you can book and bill", icon: LayoutGrid, tone: "blue", value: procedures.length },
    ...(crowded ? categories.slice(0, MAX_TILES - 1) : categories),
    ...(crowded ? [{ id: "more" as const, label: "More", hint: "All the other categories", icon: Shapes, tone: "teal" as const, value: `+${rest.length}`, more: rest }] : []),
    { id: "products", label: "Products", hint: "Medicines and products you sell, from Inventory", icon: Pill, tone: "teal", value: products.length },
  ]

  const filters = (
    <>
      <PriceFilter value={price} onChange={setPrice} />
      {isProducts ? (
        <Select size="xs" className="w-30" aria-label="Tax" placeholder="Any tax" clearable data={[...TAX_RATES, { value: "none", label: "Not set" }]} value={tax} onChange={setTax} />
      ) : (
        <Select size="xs" className="w-34" aria-label="Duration" placeholder="Any duration" clearable data={TIME_OPTIONS} value={time} onChange={setTime} />
      )}
      {filtered && (
        <Button
          variant="ghost"
          size="sm"
          className="text-[13px]!"
          onClick={() => {
            setPrice(NO_PRICE)
            setTime(null)
            setTax(null)
          }}
        >
          <X /> Clear
        </Button>
      )}
    </>
  )

  return (
    <OneScreen title="Pricing catalog">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Show" stats={stats} value={shown} onChange={setGroup} />
        {isProducts ? (
          <BigButton main icon={Plus} onClick={() => setDialog({ add: "product" })}>
            Add product
          </BigButton>
        ) : (
          <BigButton main icon={Plus} onClick={() => setDialog({ add: "treatment" })}>
            Add treatment
          </BigButton>
        )}
      </div>
      {isProducts ? (
        <DataGrid key="products" fill gridOptions={PRODUCT_GRID} rowData={productRows} toolbar={filters} columnDefs={productCols} exportName="product-prices" searchPlaceholder="Search product or notes…" />
      ) : (
        <DataGrid key="treatments" fill gridOptions={PROCEDURE_GRID} rowData={treatments} toolbar={filters} columnDefs={treatmentCols} exportName="treatment-prices" searchPlaceholder="Search treatment or notes…" />
      )}
      {(dialog?.treatment || dialog?.add === "treatment") && <ProcedureDialog procedure={dialog.treatment} onClose={close} />}
      {dialog?.product && <ProductPriceDialog item={dialog.product} onClose={close} />}
      {dialog?.add === "product" && <ItemDialog onClose={close} onSaved={close} />}
    </OneScreen>
  )
}
