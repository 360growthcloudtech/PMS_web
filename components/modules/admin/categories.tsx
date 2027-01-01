"use client"

import { useState } from "react"
import { Pencil, Plus, Search, Trash2 } from "lucide-react"
import { CategoryDialog, DeleteCategoryDialog, lookOf } from "@/components/modules/admin/category-dialogs"
import { TreatmentDialog } from "@/components/modules/admin/treatment-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Unready } from "@/components/unready"
import { BigButton, OneScreen, Pane } from "@/components/workbench"
import type { Category, Treatment } from "@/lib/api/clinic"
import { categoryList, roomList, treatmentList } from "@/lib/clinic-data"
import { useShared } from "@/lib/api/list"
import { formatINR } from "@/lib/format"
import { cn } from "@/lib/utils"

type Open = { form: "category"; category?: Category } | { form: "delete"; category: Category } | { form: "treatment"; treatment?: Treatment; inCategory?: string }

export function CategoriesModule() {
  const categoriesNow = useShared(categoryList)
  const treatmentsNow = useShared(treatmentList)
  const roomsNow = useShared(roomList)
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)
  const [categories, treatments, rooms] = [categoriesNow.data, treatmentsNow.data, roomsNow.data]
  if (!categories || !treatments || !rooms)
    return (
      <Unready
        title="Treatment categories"
        problem={categoriesNow.problem ?? treatmentsNow.problem ?? roomsNow.problem}
        retry={() => {
          void categoryList.reload()
          void treatmentList.reload()
          void roomList.reload()
        }}
      />
    )

  const q = query.trim().toLowerCase()
  const shown = categories
    .map((c) => {
      const all = treatments.filter((t) => t.categoryId === c.id)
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
          {categories.length} {categories.length === 1 ? "category" : "categories"} · {treatments.length} {treatments.length === 1 ? "treatment" : "treatments"}
        </p>
        <BigButton main icon={Plus} onClick={() => setOpen({ form: "category" })}>
          Add category
        </BigButton>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto pb-0.5 sm:auto-rows-[minmax(17rem,1fr)] sm:grid-cols-2 xl:grid-cols-3">
        {shown.map(({ category: c, count, list }) => {
          const { icon, tone, photo } = lookOf(c)
          return (
            <Pane
              key={c.id}
              icon={icon}
              tone={tone}
              photo={photo}
              title={c.name}
              note={c.note || `${count} ${count === 1 ? "treatment" : "treatments"}`}
              bodyClassName="p-1.5"
              actions={
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon-sm" title="Edit category" aria-label={`Edit ${c.name}`} onClick={() => setOpen({ form: "category", category: c })}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="hover:text-destructive" disabled={categories.length === 1 && count > 0} title="Delete category" aria-label={`Delete ${c.name}`} onClick={() => setOpen({ form: "delete", category: c })}>
                    <Trash2 />
                  </Button>
                </div>
              }
              footer={
                <>
                  <span className="flex-1 text-xs text-muted-foreground">
                    {count} {count === 1 ? "treatment" : "treatments"}
                  </span>
                  <Button variant="ghost" size="sm" className="text-[13px]! text-primary" onClick={() => setOpen({ form: "treatment", inCategory: c.id })}>
                    <Plus /> Add treatment
                  </Button>
                </>
              }
            >
              <ul>
                {list.map((p) => (
                  <li key={p.id}>
                    <button type="button" title="Edit treatment" onClick={() => setOpen({ form: "treatment", treatment: p })} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-[13px]! outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                      <span className={cn("min-w-0 flex-1 truncate", !p.isBookable && "text-muted-foreground")}>
                        {p.name}
                        {!p.isBookable && " (not bookable)"}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{p.minutes} min</span>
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
        {!shown.length && q && <p className="col-span-full self-center text-center text-sm text-muted-foreground">Nothing found for “{query.trim()}”.</p>}
      </div>

      {open?.form === "category" && <CategoryDialog category={open.category} all={categories} treatments={treatments} onClose={close} />}
      {open?.form === "delete" && <DeleteCategoryDialog category={open.category} all={categories} treatments={treatments} onClose={close} />}
      {open?.form === "treatment" && <TreatmentDialog treatment={open.treatment} inCategory={open.inCategory} categories={categories} rooms={rooms} treatments={treatments} onClose={close} />}
    </OneScreen>
  )
}
