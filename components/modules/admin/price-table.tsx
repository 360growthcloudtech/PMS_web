"use client"

// Shared by the pricing and package tables.
import type { ColDef, GridOptions } from "ag-grid-community"
import { NumberInput, Select } from "@mantine/core"
import { inrFormatter } from "@/components/grid-cells"
import { act } from "@/lib/act"

type Compare = "max" | "min" | "is" | "between"
const COMPARE: { value: Compare; label: string }[] = [
  { value: "max", label: "≤ Up to" },
  { value: "min", label: "≥ At least" },
  { value: "is", label: "= Exactly" },
  { value: "between", label: "↔ Between" },
]
export interface PriceRule {
  compare: Compare
  from: number | string
  to: number | string
}
export const NO_PRICE: PriceRule = { compare: "max", from: "", to: "" }

/** An empty amount does not filter. */
export function priceMatches(price: number, { compare, from, to }: PriceRule) {
  if (compare === "between") {
    const ends = [from === "" ? 0 : Number(from), to === "" ? Infinity : Number(to)].sort((a, b) => a - b)
    return price >= ends[0] && price <= ends[1]
  }
  if (from === "") return true
  return compare === "max" ? price <= Number(from) : compare === "min" ? price >= Number(from) : price === Number(from)
}

export function PriceFilter({ value, onChange }: { value: PriceRule; onChange: (v: PriceRule) => void }) {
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

export const PRICE_GRID: GridOptions = {
  rowHeight: 52,
  headerHeight: 36,
  tooltipShowDelay: 300,
  singleClickEdit: true,
  stopEditingWhenCellsLoseFocus: true,
  // "equals": a cell also shows things beside its own value, so a changed row is always drawn again.
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 90, cellStyle: { lineHeight: "50px" }, equals: () => false },
}

export function TwoLines({ icon, name, sub }: { icon: React.ReactNode; name: string; sub: React.ReactNode }) {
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

/** Typed straight into the cell; anything that is not a price is ignored. */
export const editablePrice = <T extends { name: string; price: number }>(save: (row: T) => Promise<void>): ColDef<T> => ({
  headerName: "Price",
  headerTooltip: "Before tax. Click a price to change it.",
  editable: true,
  cellEditor: "agNumberCellEditor",
  cellEditorParams: { min: 1, precision: 0 },
  valueFormatter: inrFormatter,
  valueSetter: ({ data, newValue }) => {
    const price = Number(newValue)
    if (!(price >= 1) || price === data.price) return false
    void act(save({ ...data, price }), "Price saved", data.name)
    return false
  },
  minWidth: 105,
})
