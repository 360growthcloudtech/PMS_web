"use client"

import { useMemo, useState } from "react"
import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { DataGrid } from "@/components/data-grid"
import { inrFormatter } from "@/components/grid-cells"
import { PageHeader } from "@/components/page-header"
import { CATEGORY_STYLES } from "@/components/schedule-calendar"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { getInventoryItem, procedures } from "@/lib/data"
import { cn } from "@/lib/utils"
import type { Procedure, ProcedureCategory } from "@/lib/types"

const CATEGORIES: ProcedureCategory[] = ["Hair", "Aesthetic", "Skin", "Laser", "Wellness"]

function CategoryCell({ value }: ICellRendererParams) {
  return <span className={cn("rounded-md border-l-[3px] px-2 py-0.5 text-xs font-medium", CATEGORY_STYLES[value as ProcedureCategory])}>{value}</span>
}

function ActiveCell({ value, data }: ICellRendererParams<Procedure>) {
  return (
    <div className="flex h-full items-center">
      <Switch size="sm" defaultChecked={value} onCheckedChange={(v) => toast.success(`${data?.name} ${v ? "activated" : "deactivated"}`)} />
    </div>
  )
}

export function ProceduresModule() {
  const [category, setCategory] = useState<"all" | ProcedureCategory>("all")
  const rows = useMemo(() => (category === "all" ? procedures : procedures.filter((p) => p.category === category)), [category])

  const columnDefs = useMemo<ColDef<Procedure>[]>(
    () => [
      { field: "name", minWidth: 260, pinned: "left", cellClass: "font-medium" },
      { field: "category", cellRenderer: CategoryCell, maxWidth: 140 },
      { field: "price", valueFormatter: inrFormatter, maxWidth: 130, editable: true },
      { field: "duration", headerName: "Duration (min)", maxWidth: 140, editable: true },
      { field: "roomType", headerName: "Room type", maxWidth: 160 },
      { field: "gst", headerName: "GST %", maxWidth: 100 },
      {
        headerName: "Consumables",
        valueGetter: (p) => p.data?.consumables.map((c) => `${getInventoryItem(c.itemId, "BR-MUM")?.name} × ${c.qty}`).join(", ") || "—",
        minWidth: 300,
        tooltipValueGetter: (p) => p.value,
      },
      { field: "active", cellRenderer: ActiveCell, maxWidth: 100, filter: false },
    ],
    []
  )

  return (
    <>
      <PageHeader
        title="Procedure master"
        description="Procedures under Hair, Aesthetic, Skin, Laser and Wellness — each with price, duration, room type and consumables. Price and duration are editable inline."
        actions={
          <Button onClick={() => toast.info("Procedure form would open here")}>
            <Plus /> Add procedure
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(category === c ? "all" : c)}
            className={cn("rounded-xl border-l-4 border bg-card p-3 text-left transition hover:shadow-sm", CATEGORY_STYLES[c], category === c && "ring-2 ring-primary")}
          >
            <p className="text-sm font-semibold">{c}</p>
            <p className="text-xs text-muted-foreground">{procedures.filter((p) => p.category === c).length} procedures</p>
          </button>
        ))}
      </div>
      <DataGrid
        rowData={rows}
        columnDefs={columnDefs}
        autoHeight
        exportName="procedures"
        searchPlaceholder="Search procedures…"
        gridOptions={{ singleClickEdit: true, stopEditingWhenCellsLoseFocus: true }}
        toolbar={
          <ToggleGroup type="single" variant="outline" size="sm" value={category} onValueChange={(v) => v && setCategory(v as typeof category)}>
            <ToggleGroupItem value="all">All</ToggleGroupItem>
            {CATEGORIES.map((c) => (
              <ToggleGroupItem key={c} value={c}>
                {c}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      />
    </>
  )
}
