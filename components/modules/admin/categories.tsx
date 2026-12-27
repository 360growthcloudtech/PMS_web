"use client"

import { useState } from "react"
import { Pencil, Plus, Search, Trash2 } from "lucide-react"
import { CategoryDialog, DeleteCategoryDialog, lookOf } from "@/components/modules/admin/category-dialogs"
import { ProcedureDialog } from "@/components/modules/admin/procedure-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { BigButton, OneScreen, Pane } from "@/components/workbench"
import { formatINR } from "@/lib/format"
import type { Category, Procedure } from "@/lib/types"
import { cn } from "@/lib/utils"

type Open = { form: "category"; category?: Category } | { form: "delete"; category: Category } | { form: "treatment"; procedure?: Procedure; inCategory?: string }

export function CategoriesModule() {
  const { categories, procedures } = useClinicSetup()
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)

  const q = query.trim().toLowerCase()
  const shown = categories
    .map((c) => {
      const all = procedures.filter((p) => p.category === c.name)
      const whole = !q || c.name.toLowerCase().includes(q)
      return { category: c, count: all.length, whole, list: whole ? all : all.filter((p) => p.name.toLowerCase().includes(q)) }
    })
    .filter((s) => s.whole || s.list.length)

  return (
    <OneScreen title="Treatment categories">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search categories" placeholder="Search category or treatment…" className="pl-8" />
        </div>
        <p className="flex-1 text-[13px] text-muted-foreground max-sm:hidden">
          {categories.length} categories · {procedures.length} treatments
        </p>
        <BigButton main icon={Plus} onClick={() => setOpen({ form: "category" })}>
          Add category
        </BigButton>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto pb-0.5 sm:auto-rows-[minmax(17rem,1fr)] sm:grid-cols-2 xl:grid-cols-3">
        {shown.map(({ category: c, count, list }) => {
          const { icon, tone } = lookOf(c.name)
          return (
            <Pane
              key={c.id}
              icon={icon}
              tone={tone}
              title={c.name}
              note={c.note || `${count} ${count === 1 ? "treatment" : "treatments"}`}
              bodyClassName="p-1.5"
              actions={
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon-sm" title="Edit category" aria-label={`Edit ${c.name}`} onClick={() => setOpen({ form: "category", category: c })}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="hover:text-destructive" disabled={categories.length === 1} title="Delete category" aria-label={`Delete ${c.name}`} onClick={() => setOpen({ form: "delete", category: c })}>
                    <Trash2 />
                  </Button>
                </div>
              }
              footer={
                <>
                  <span className="flex-1 text-xs text-muted-foreground">
                    {count} {count === 1 ? "treatment" : "treatments"}
                  </span>
                  <Button variant="ghost" size="sm" className="text-[13px]! text-primary" onClick={() => setOpen({ form: "treatment", inCategory: c.name })}>
                    <Plus /> Add treatment
                  </Button>
                </>
              }
            >
              <ul>
                {list.map((p) => (
                  <li key={p.id}>
                    <button type="button" title="Edit treatment" onClick={() => setOpen({ form: "treatment", procedure: p })} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-[13px]! outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                      <span className={cn("min-w-0 flex-1 truncate", !p.active && "text-muted-foreground")}>
                        {p.name}
                        {!p.active && " (not bookable)"}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{p.duration} min</span>
                      <span className="w-18 shrink-0 text-right font-medium tabular-nums">{formatINR(p.price)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {!list.length && <p className="grid h-full place-items-center px-4 text-center text-[13px] text-muted-foreground">No treatments here yet.</p>}
            </Pane>
          )
        })}
        {!q && (
          <button type="button" onClick={() => setOpen({ form: "category" })} className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-muted-foreground transition-colors outline-none hover:border-primary/50 hover:bg-primary/5 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
            <Plus className="size-6" />
            <span className="text-sm font-medium">New category</span>
          </button>
        )}
        {!shown.length && <p className="col-span-full self-center text-center text-sm text-muted-foreground">Nothing found for “{query.trim()}”.</p>}
      </div>

      {open?.form === "category" && <CategoryDialog category={open.category} onClose={close} />}
      {open?.form === "delete" && <DeleteCategoryDialog category={open.category} onClose={close} />}
      {open?.form === "treatment" && <ProcedureDialog procedure={open.procedure} inCategory={open.inCategory} onClose={close} />}
    </OneScreen>
  )
}
