"use client"

import { useState } from "react"
import { Select, Textarea, TextInput } from "@mantine/core"
import { Activity, Droplets, Flower2, Heart, Leaf, Scissors, Shapes, Smile, Sparkles, Sun, Syringe, Tag, Trash2, Zap, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { renameBilledCategory } from "@/components/use-clinic-records"
import { newId, removeCategory, saveCategory, useClinicSetup } from "@/components/use-clinic-setup"
import { TONES } from "@/components/workbench"
import { categories, RESERVED_CATEGORIES } from "@/lib/categories"
import type { Category } from "@/lib/types"
import { cn } from "@/lib/utils"

const ICONS: Record<Category["icon"], LucideIcon> = { scissors: Scissors, sparkles: Sparkles, droplets: Droplets, zap: Zap, heart: Heart, leaf: Leaf, syringe: Syringe, sun: Sun, smile: Smile, flower: Flower2, activity: Activity, tag: Tag }
const ICON_KEYS = Object.keys(ICONS) as Category["icon"][]
const TONE_KEYS = Object.keys(TONES) as Category["tone"][]

/** The icon and colour of the category with this name. */
export function lookOf(name: string) {
  const c = categories.find((x) => x.name === name)
  return { icon: ICONS[c?.icon ?? "tag"], tone: c?.tone ?? ("teal" as const) }
}

function Picks<T extends string>({ label, options, value, onChange, render }: { label: string; options: T[]; value: T; onChange: (v: T) => void; render: (v: T) => { className: string; icon: LucideIcon } }) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const { className, icon: Icon } = render(o)
          return (
            <button key={o} type="button" aria-label={o} title={o} aria-pressed={value === o} onClick={() => onChange(o)} className={cn("grid size-9 place-items-center rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className, value === o && "ring-2 ring-primary ring-offset-2 ring-offset-card")}>
              <Icon className="size-4" />
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function CategoryDialog({ category, onClose }: { category?: Category; onClose: () => void }) {
  const { categories: all, procedures } = useClinicSetup()
  const [name, setName] = useState(category?.name ?? "")
  const [note, setNote] = useState(category?.note ?? "")
  const [icon, setIcon] = useState<Category["icon"]>(category?.icon ?? "leaf")
  const [tone, setTone] = useState<Category["tone"]>(category?.tone ?? TONE_KEYS.find((t) => !all.some((c) => c.tone === t)) ?? "blue")

  const clean = name.trim().replace(/\s+/g, " ")
  const same = (x: string) => x.toLowerCase() === clean.toLowerCase()
  const problem = !clean ? "Enter the category name" : all.some((c) => c.id !== category?.id && same(c.name)) ? "This category already exists" : RESERVED_CATEGORIES.some(same) ? `Bills already use “${clean}” for something else` : ""
  const count = category ? procedures.filter((p) => p.category === category.name).length : 0

  const save = () => {
    saveCategory({ id: category?.id ?? newId("CT"), name: clean, note: note.trim() || undefined, icon, tone })
    if (category && category.name !== clean) renameBilledCategory(category.name, clean)
    toast.success(category ? `${clean} updated` : `${clean} added`, { description: category ? undefined : "You can now choose it when adding a treatment." })
    onClose()
  }

  return (
    <FormDialog className="sm:max-w-lg" icon={Shapes} title={category ? "Edit category" : "Add category"} description={count ? `A new name also shows on its ${count} ${count === 1 ? "treatment" : "treatments"} and in reports` : "Groups treatments in booking, prices and reports"} problem={problem} submit={category ? "Save changes" : "Add category"} onSubmit={save} onClose={onClose}>
      <TextInput label="Category name" required placeholder="e.g. Anti-ageing" maxLength={24} value={name} onChange={(e) => setName(e.currentTarget.value)} />
      <Textarea label="Description" placeholder="What kind of treatments go here" autosize minRows={2} maxRows={3} maxLength={90} value={note} onChange={(e) => setNote(e.currentTarget.value)} />
      <Picks label="Icon" options={ICON_KEYS} value={icon} onChange={setIcon} render={(i) => ({ className: i === icon ? TONES[tone] : "bg-muted text-muted-foreground hover:text-foreground", icon: ICONS[i] })} />
      <Picks label="Colour" options={TONE_KEYS} value={tone} onChange={setTone} render={(t) => ({ className: TONES[t], icon: ICONS[icon] })} />
    </FormDialog>
  )
}

export function DeleteCategoryDialog({ category, onClose }: { category: Category; onClose: () => void }) {
  const { categories: all, procedures } = useClinicSetup()
  const [moveTo, setMoveTo] = useState<string | null>(null)
  const count = procedures.filter((p) => p.category === category.name).length
  const treatments = `${count} ${count === 1 ? "treatment" : "treatments"}`
  return (
    <FormDialog
      className="sm:max-w-md"
      icon={Trash2}
      title={`Delete ${category.name}?`}
      description={count ? `It has ${treatments}. Choose where they go first.` : "No treatment is in this category."}
      problem={count && !moveTo ? "Choose a category" : ""}
      submit={count ? "Move and delete" : "Delete"}
      onClose={onClose}
      onSubmit={() => {
        const undo = removeCategory(category.id, moveTo ?? undefined)
        toast.success(`${category.name} deleted`, { description: moveTo ? `${treatments} moved to ${moveTo}` : undefined, action: { label: "Undo", onClick: undo } })
        onClose()
      }}
    >
      {count > 0 && <Select label={`Move ${treatments} to`} required placeholder="Choose a category" data={all.filter((c) => c.id !== category.id).map((c) => c.name)} value={moveTo} onChange={setMoveTo} comboboxProps={inDialog} />}
      <p className="text-[13px] text-muted-foreground">Bills already made stay under {category.name} in reports.</p>
    </FormDialog>
  )
}
