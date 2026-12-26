"use client"

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  AllCommunityModule,
  ModuleRegistry,
  themeQuartz,
  type ColDef,
  type GridOptions,
  type GridReadyEvent,
  type RowClickedEvent,
} from "ag-grid-community"
import { AgGridReact } from "ag-grid-react"
import { Download, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

ModuleRegistry.registerModules([AllCommunityModule])

// AG Grid Community theme wired to the shadcn design tokens, so the grid
// follows light/dark mode without any extra configuration.
const gridTheme = themeQuartz.withParams({
  accentColor: "var(--primary)",
  backgroundColor: "var(--card)",
  foregroundColor: "var(--foreground)",
  borderColor: "var(--border)",
  chromeBackgroundColor: "var(--muted)",
  headerBackgroundColor: "var(--muted)",
  headerTextColor: "var(--muted-foreground)",
  headerFontWeight: 500,
  rowHoverColor: "color-mix(in oklab, var(--primary) 6%, transparent)",
  selectedRowBackgroundColor: "color-mix(in oklab, var(--primary) 12%, transparent)",
  oddRowBackgroundColor: "var(--card)",
  fontFamily: "inherit",
  fontSize: 13,
  headerFontSize: 12,
  rowHeight: 44,
  headerHeight: 40,
  wrapperBorderRadius: 10,
  borderRadius: 6,
  browserColorScheme: "inherit",
  inputFocusBorder: { color: "var(--ring)" },
})

export interface DataGridProps<T> {
  rowData: T[]
  columnDefs: ColDef<T>[]
  /** Fixed height in px. Use `autoHeight` for small tables instead. */
  height?: number
  autoHeight?: boolean
  /** Take the height left in a flex column, so the page itself does not scroll. Small screens get most of the screen. */
  fill?: boolean
  pageSize?: number
  searchPlaceholder?: string
  exportName?: string
  /** Shown at the start of the toolbar. */
  title?: React.ReactNode
  /** Stays at the bottom while the rows scroll, and is part of the CSV. */
  totalRow?: Partial<T>
  toolbar?: React.ReactNode
  toolbarClassName?: string
  /** Extra row between the toolbar and the table, e.g. filter chips. */
  subToolbar?: React.ReactNode
  onRowClicked?: (row: T) => void
  gridOptions?: GridOptions<T>
  className?: string
  hideSearch?: boolean
}

export function DataGrid<T>({
  rowData,
  columnDefs,
  height = 520,
  autoHeight,
  fill,
  pageSize = 20,
  searchPlaceholder = "Search…",
  exportName,
  title,
  totalRow,
  toolbar,
  toolbarClassName,
  subToolbar,
  onRowClicked,
  gridOptions,
  className,
  hideSearch,
}: DataGridProps<T>) {
  const gridRef = useRef<AgGridReact<T>>(null)
  const [quickFilter, setQuickFilter] = useState("")

  const defaultColDef = useMemo<ColDef<T>>(
    () => ({ sortable: true, resizable: true, filter: true, flex: 1, minWidth: 110 }),
    []
  )

  // Next keeps a page's state when you leave it, but the grid is rebuilt on return
  // from the props of its first render. Hand it the current ones again.
  const pinnedBottomRowData = useMemo(() => (totalRow ? [totalRow] : undefined), [totalRow])
  const latest = useRef({ rowData, columnDefs, quickFilter, pinnedBottomRowData })
  useLayoutEffect(() => {
    latest.current = { rowData, columnDefs, quickFilter, pinnedBottomRowData }
  }, [rowData, columnDefs, quickFilter, pinnedBottomRowData])
  const handleGridReady = useCallback((e: GridReadyEvent<T>) => {
    const now = latest.current
    e.api.updateGridOptions({ rowData: now.rowData, columnDefs: now.columnDefs, quickFilterText: now.quickFilter, pinnedBottomRowData: now.pinnedBottomRowData })
  }, [])

  const exportCsv = useCallback(() => {
    gridRef.current?.api.exportDataAsCsv({
      fileName: `${exportName ?? "export"}.csv`,
      // Some columns are shown inside another cell but still belong in the file.
      columnKeys: gridRef.current.api.getColumns()?.filter((c) => c.getColId() !== "view" && !c.getColId().startsWith("ag-Grid") && (c.isVisible() || c.getColDef().context?.exportHidden)),
    })
  }, [exportName])

  const handleRowClicked = useCallback(
    (e: RowClickedEvent<T>) => {
      // Links and buttons inside the row do their own thing.
      if ((e.event?.target as Element | null)?.closest?.("a[href], button")) return
      if (e.data && onRowClicked) onRowClicked(e.data)
    },
    [onRowClicked]
  )

  return (
    <div className={cn("flex flex-col gap-3", fill && "min-h-0 flex-1", className)}>
      {(!hideSearch || title || toolbar || exportName) && (
        <div className={cn("flex flex-wrap items-center gap-2", toolbarClassName)}>
          {title}
          {!hideSearch && (
            <div className="relative w-full max-w-xs">
              <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 pl-8"
              />
            </div>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {toolbar}
            {exportName && (
              <Button variant="outline" size="sm" onClick={exportCsv}>
                <Download />
                Export CSV
              </Button>
            )}
          </div>
        </div>
      )}
      {subToolbar}
      <div style={autoHeight || fill ? undefined : { height }} className={cn(fill && "max-lg:h-[75dvh] lg:min-h-0 lg:flex-1", onRowClicked && "[&_.ag-row]:cursor-pointer")}>
        <AgGridReact<T>
          ref={gridRef}
          theme={gridTheme}
          rowData={rowData}
          columnDefs={columnDefs}
          pinnedBottomRowData={pinnedBottomRowData}
          defaultColDef={defaultColDef}
          quickFilterText={quickFilter}
          pagination={!autoHeight}
          paginationPageSize={pageSize}
          paginationPageSizeSelector={[...new Set([10, 20, 50, 100, pageSize])].sort((a, b) => a - b)}
          domLayout={autoHeight ? "autoHeight" : "normal"}
          animateRows
          onGridReady={handleGridReady}
          onRowClicked={onRowClicked ? handleRowClicked : undefined}
          {...gridOptions}
        />
      </div>
    </div>
  )
}
