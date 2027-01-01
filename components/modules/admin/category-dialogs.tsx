"use client"

import { useState } from "react"
import { Select, Textarea, TextInput } from "@mantine/core"
import { Activity, Droplets, Flower2, Heart, Leaf, Scissors, Shapes, Smile, Sparkles, Sun, Syringe, Tag, Trash2, Zap, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { ImageField } from "@/components/image-field"
import { TONES } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { Category, Treatment } from "@/lib/api/clinic"
import { categoryList, change, treatmentList } from "@/lib/clinic-data"
import { photoUrl, uploadPhoto } from "@/lib/photo"
import { cn } from "@/lib/utils"

const ICONS: Record<string, LucideIcon> = { scissors: Scissors, sparkles: Sparkles, droplets: Droplets, zap: Zap, heart: Heart, leaf: Leaf, syringe: Syringe, sun: Sun, smile: Smile, flower: Flower2, activity: Activity, tag: Tag }
type Tone = keyof typeof TONES
const TONE_KEYS = Object.keys(TONES) as Tone[]

/** The image of a category, and the icon and colour that stand in for it while there is none. */
export const lookOf = (category?: Category) => ({ photo: category?.photo ? photoUrl(category.photo) : undefined, icon: ICONS[category?.icon ?? ""] ?? Tag, tone: TONE_KEYS.find((t) => t === category?.tone) ?? ("teal" as const) })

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

export function CategoryDialog({ category, all, treatments, onClose }: { category?: Category; all: Category[]; treatments: Treatment[]; onClose: () => void }) {
  const [name, setName] = useState(category?.name ?? "")
  const [note, setNote] = useState(category?.note ?? "")
  const icon = category?.icon || "tag"
  /** `name` is missing until the image is in the storage. */
  const [photo, setPhoto] = useState<{ name?: string; src: string } | undefined>(category?.photo ? { name: category.photo, src: photoUrl(category.photo) } : undefined)
  const [tone, setTone] = useState<Tone>(category ? lookOf(category).tone : TONE_KEYS.find((t) => !all.some((c) => c.tone === t)) ?? "blue")

  const clean = name.trim().replace(/\s+/g, " ")
  const same = (x: string) => x.toLowerCase() === clean.toLowerCase()
  const problem = !clean ? "Enter the category name" : all.some((c) => c.id !== category?.id && same(c.name)) ? "This category already exists" : ""
  const count = treatments.filter((t) => t.categoryId === category?.id).length

  const save = async () => {
    const saved = photo && (photo.name ?? (await uploadPhoto("categories", photo.src)))
    // Kept, so that a second try does not upload it again.
    if (photo) setPhoto({ ...photo, name: saved })
    const categoryDetails = { name: clean, note: note.trim(), icon, tone, photo: saved ?? null }
    await change(category ? api.categories.save({ id: category.id, categoryDetails }) : api.categories.add({ categoryDetails }), categoryList)
    toast.success(category ? `${clean} updated` : `${clean} added`, { description: category ? undefined : "You can now choose it when adding a treatment." })
    onClose()
  }

  return (
    <FormDialog className="sm:max-w-lg" icon={Shapes} title={category ? "Edit category" : "Add category"} description={count ? `A new name also shows on its ${count} ${count === 1 ? "treatment" : "treatments"} and in reports` : "Groups treatments in booking, prices and reports"} problem={problem} submit={category ? "Save changes" : "Add category"} onSubmit={save} onClose={onClose}>
      <TextInput label="Category name" required placeholder="e.g. Anti-ageing" maxLength={24} value={name} onChange={(e) => setName(e.currentTarget.value)} />
      <Textarea label="Description" placeholder="What kind of treatments go here" autosize minRows={2} maxRows={3} maxLength={90} value={note} onChange={(e) => setNote(e.currentTarget.value)} />
      <ImageField label="Image" hint="One image. A square one looks best." value={photo?.src} onChange={(src) => setPhoto(src ? { src } : undefined)} />
      {!photo && <Picks label="Colour" options={TONE_KEYS} value={tone} onChange={setTone} render={(t) => ({ className: TONES[t], icon: ICONS[icon] ?? Tag })} />}
    </FormDialog>
  )
}

export function DeleteCategoryDialog({ category, all, treatments: everything, onClose }: { category: Category; all: Category[]; treatments: Treatment[]; onClose: () => void }) {
  const [moveTo, setMoveTo] = useState<string | null>(null)
  const count = everything.filter((t) => t.categoryId === category.id).length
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
      onSubmit={async () => {
        await change(api.categories.remove({ id: category.id, moveTo: moveTo ?? undefined }), categoryList, treatmentList)
        toast.success(`${category.name} deleted`, { description: moveTo ? `${treatments} moved to ${all.find((c) => c.id === moveTo)?.name}` : undefined })
        onClose()
      }}
    >
      {count > 0 && <Select label={`Move ${treatments} to`} required placeholder="Choose a category" data={all.filter((c) => c.id !== category.id).map((c) => ({ value: c.id, label: c.name }))} allowDeselect={false} value={moveTo} onChange={setMoveTo} comboboxProps={inDialog} />}
      <p className="text-[13px] text-muted-foreground">Bills already made stay under {category.name} in reports.</p>
    </FormDialog>
  )
}
