"use client"

import { useMemo } from "react"
import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { Boxes, CalendarClock, PackageMinus, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, PatientIdCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { addDays, branchName, consumableUsage, getInventoryItem, inBranch, inventory, procedureName, staffName, TODAY } from "@/lib/data"
import { formatINRCompact } from "@/lib/format"
import type { ConsumableUsage, InventoryItem } from "@/lib/types"

const stockState = (i: InventoryItem) => (i.stock === 0 ? "Out of stock" : i.stock <= i.reorderLevel ? "Low stock" : "In stock")

function StockCell({ data }: ICellRendererParams<InventoryItem>) {
  if (!data) return null
  const pct = Math.min(100, (data.stock / (data.reorderLevel * 4)) * 100)
  return (
    <div className="flex h-full items-center gap-2">
      <span className="w-10 text-right font-mono tabular-nums">{data.stock}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${data.stock <= data.reorderLevel ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function ReorderCell({ data }: ICellRendererParams<InventoryItem>) {
  if (!data || data.stock > data.reorderLevel) return null
  return (
    <Button size="xs" variant="outline" onClick={() => toast.success(`PO raised for ${data.name}`, { description: `${data.reorderLevel * 3} ${data.unit} from ${data.supplier}` })}>
      Reorder
    </Button>
  )
}

export function InventoryModule() {
  const { branch } = useBranch()
  const items = useMemo(() => inBranch(inventory, branch), [branch])
  const usage = useMemo(() => inBranch(consumableUsage, branch), [branch])

  const low = items.filter((i) => i.stock <= i.reorderLevel)
  const expiring = items.filter((i) => i.expiry <= addDays(TODAY, 90))
  const value = items.reduce((s, i) => s + i.stock * i.unitCost, 0)

  const itemCols = useMemo<ColDef<InventoryItem>[]>(
    () => [
      { field: "name", minWidth: 240, pinned: "left", cellClass: "font-medium" },
      { field: "sku", headerName: "SKU", maxWidth: 140, cellClass: "font-mono text-xs" },
      { field: "category", maxWidth: 160 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { field: "stock", cellRenderer: StockCell, minWidth: 170 },
      { field: "unit", maxWidth: 100 },
      { field: "reorderLevel", headerName: "Reorder at", maxWidth: 120 },
      { headerName: "State", valueGetter: (p) => (p.data ? stockState(p.data) : ""), cellRenderer: (p: ICellRendererParams) => <StatusBadge status={p.value} />, maxWidth: 140 },
      { field: "unitCost", headerName: "Unit cost", valueFormatter: inrFormatter, maxWidth: 120 },
      { field: "expiry", valueFormatter: dateFormatter, cellClass: (p) => (p.value <= addDays(TODAY, 90) ? "text-amber-600 font-medium" : "") },
      { field: "supplier" },
      { headerName: "", cellRenderer: ReorderCell, maxWidth: 110, sortable: false, filter: false },
    ],
    [branch]
  )

  const usageCols = useMemo<ColDef<ConsumableUsage>[]>(
    () => [
      { field: "date", valueFormatter: dateFormatter, maxWidth: 130 },
      { field: "itemId", headerName: "Item", valueGetter: (p) => (p.data ? getInventoryItem(p.data.itemId, p.data.branchId)?.name : ""), minWidth: 220 },
      { field: "qty", maxWidth: 80 },
      { field: "procedureId", headerName: "Procedure", valueFormatter: (p) => procedureName(p.value), minWidth: 200 },
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 200 },
      { field: "staffId", headerName: "Used by", valueFormatter: (p) => staffName(p.value) },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
    ],
    [branch]
  )

  return (
    <>
      <PageHeader title="Inventory & consumables" description="Products used in each procedure are deducted from stock and linked to the patient and therapist." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Stock value" value={formatINRCompact(value)} icon={Boxes} />
        <StatCard label="Low / out of stock" value={low.length} icon={TriangleAlert} tone="danger" />
        <StatCard label="Expiring in 90 days" value={expiring.length} icon={CalendarClock} tone="warning" />
        <StatCard label="Consumables used (14 days)" value={usage.reduce((s, u) => s + u.qty, 0)} icon={PackageMinus} tone="info" />
      </div>
      <Tabs defaultValue="stock">
        <TabsList>
          <TabsTrigger value="stock">Stock</TabsTrigger>
          <TabsTrigger value="usage">Usage log</TabsTrigger>
        </TabsList>
        <TabsContent value="stock" className="mt-2">
          <DataGrid rowData={items} columnDefs={itemCols} height={560} exportName="inventory" searchPlaceholder="Search item, SKU, supplier…" />
        </TabsContent>
        <TabsContent value="usage" className="mt-2">
          <DataGrid rowData={usage} columnDefs={usageCols} height={560} exportName="consumable-usage" searchPlaceholder="Search usage…" />
        </TabsContent>
      </Tabs>
    </>
  )
}
