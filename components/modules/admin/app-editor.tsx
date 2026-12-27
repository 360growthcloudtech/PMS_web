"use client"

// Editing one part of the patient app: its own texts, then its cards.
import { useId, useRef, useState } from "react"
import { NumberInput, Select, Textarea, TextInput } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import dayjs from "dayjs"
import { ArrowDown, ArrowUp, Check, ChevronDown, EyeOff, GripVertical, ImageIcon, Plus, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { APP_ICONS, PROMISE_ICONS } from "@/components/modules/admin/app-icons"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { useClinicSetup, newId } from "@/components/use-clinic-setup"
import { Segments, SwitchRow } from "@/components/workbench"
import { fromRight, HOME_TAB, KINDS, linksOf, newItem, PHOTOS, showing, type AppDesign, type AppItem, type AppSection, type Field, type Tone } from "@/lib/app-design"
import { TODAY } from "@/lib/data"
import { formatDateShort } from "@/lib/format"
import { readPhoto } from "@/lib/photo"
import { cn } from "@/lib/utils"

const MAX_PHOTO_MB = 15

function PhotoField({ label, value, onChange }: { label: string; value?: string; onChange: (src: string) => void }) {
  const [open, setOpen] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const upload = async (f?: File) => {
    if (!f) return
    if (f.size > MAX_PHOTO_MB * 1_048_576) return void toast.error("This photo is too big", { description: `Use one up to ${MAX_PHOTO_MB} MB.` })
    try {
      onChange(await readPhoto(f))
      setOpen(false)
    } catch {
      toast.error("This file is not a picture", { description: "Use a PNG, JPG or WebP file." })
    }
  }
  return (
    <div className="space-y-1">
      <p className="text-[13px] font-medium">{label}</p>
      <div className="flex items-center gap-3 rounded-xl border p-2">
        <span className="grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element -- may be a photo just uploaded */}
          {value ? <img src={value} alt="" className={cn("size-full object-cover", fromRight(value) && "object-right")} /> : <ImageIcon className="size-5" />}
        </span>
        <div className="flex flex-wrap gap-1.5">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="text-[13px]!">
                Choose
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-3">
              <p className="mb-2 text-xs text-muted-foreground">Photos in the app</p>
              <div className="grid grid-cols-4 gap-2">
                {PHOTOS.map((p) => (
                  <button
                    key={p.src}
                    type="button"
                    aria-label={p.name}
                    aria-pressed={value === p.src}
                    title={p.name}
                    onClick={() => {
                      onChange(p.src)
                      setOpen(false)
                    }}
                    className={cn("overflow-hidden rounded-lg ring-offset-2 outline-none hover:ring-2 hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring", value === p.src && "ring-2 ring-primary")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- small copies of the app's own photos */}
                    <img src={p.src} alt="" className={cn("aspect-square w-full object-cover", fromRight(p.src) && "object-right")} />
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => file.current?.click()}>
            <Upload /> Upload
          </Button>
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label={`Upload ${label}`}
            onChange={(e) => {
              upload(e.target.files?.[0])
              e.target.value = ""
            }}
          />
        </div>
      </div>
    </div>
  )
}

const TONE_SWATCH: Record<Tone, { label: string; className: string }> = {
  plain: { label: "White", className: "bg-white" },
  ivory: { label: "Cream", className: "bg-[#FBF7F0]" },
  mist: { label: "Tint", className: "bg-[#EEF3F9]" },
}

function FieldInput({ field, value, design, onChange }: { field: Field; value: AppSection; design: AppDesign; onChange: (patch: Partial<AppSection>) => void }) {
  const { key, label, type = "text", hint, max, must } = field
  const set = (v: unknown) => onChange({ [key]: v } as Partial<AppSection>)
  const text = String(value[key] ?? "")
  switch (type) {
    case "photo":
      return <PhotoField label={label} value={value[key] as string | undefined} onChange={set} />
    case "long":
      return <Textarea label={label} description={hint} required={must} autosize minRows={2} maxRows={6} maxLength={max} value={text} onChange={(e) => set(e.currentTarget.value)} />
    case "money":
      return <NumberInput size="sm" label={label} required={must} prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls value={(value[key] as number | undefined) ?? ""} onChange={(v) => set(v === "" ? undefined : Number(v))} />
    case "link":
      return <Select size="sm" label={label} searchable allowDeselect={false} placeholder="Choose" data={linksOf(design)} value={text || null} onChange={(v) => v && set(v)} />
    case "date":
      return <DatePickerInput size="sm" label={label} clearable defaultDate={TODAY} placeholder={key === "from" ? "Right away" : "No end"} valueFormat="DD MMM YYYY" value={text || null} onChange={(d) => set(d ? dayjs(d).format("YYYY-MM-DD") : undefined)} />
    case "switch":
      return (
        <div className="rounded-xl border px-3 py-2.5">
          <SwitchRow label={label} checked={!!value[key]} onChange={set} />
        </div>
      )
    case "columns":
      return (
        <div className="flex items-center justify-between gap-2 text-[13px] font-medium">
          {label}
          <Segments label={label} options={[{ value: "3", label: "3 large" }, { value: "4", label: "4 small" }]} value={value.columns ?? "4"} onChange={set} />
        </div>
      )
    case "tone":
      return (
        <div className="flex items-center justify-between gap-2 text-[13px] font-medium">
          {label}
          <div role="group" aria-label={label} className="flex gap-1.5">
            {(Object.keys(TONE_SWATCH) as Tone[]).map((t) => {
              const on = (value.tone ?? "plain") === t
              return (
                <button key={t} type="button" aria-pressed={on} onClick={() => set(t)} className={cn("flex h-8 items-center gap-1.5 rounded-lg border pr-2.5 pl-1.5 text-xs! text-muted-foreground outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring", on && "border-primary bg-primary/10 font-medium! text-primary")}>
                  <span className={cn("size-5 rounded-md border", TONE_SWATCH[t].className)} /> {TONE_SWATCH[t].label}
                </button>
              )
            })}
          </div>
        </div>
      )
    case "icon":
      return (
        <div className="space-y-1">
          <p className="text-[13px] font-medium">{label}</p>
          <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
            {Object.entries(PROMISE_ICONS).map(([id, { label: name, icon: Icon }]) => (
              <button key={id} type="button" aria-label={name} title={name} aria-pressed={text === id} onClick={() => set(id)} className={cn("grid size-9 place-items-center rounded-lg border text-muted-foreground outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring", text === id && "border-primary bg-primary/10 text-primary")}>
                <Icon className="size-4.5" />
              </button>
            ))}
          </div>
        </div>
      )
    default:
      return <TextInput size="sm" label={label} description={hint} required={must} maxLength={max} inputWrapperOrder={["label", "input", "description"]} value={text} onChange={(e) => set(e.currentTarget.value)} />
  }
}

function Fields({ fields, ...rest }: { fields: Field[]; value: AppSection; design: AppDesign; onChange: (patch: Partial<AppSection>) => void }) {
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      {fields.map((f) => (
        <div key={f.key} className={cn("min-w-0", !f.half && "col-span-2")}>
          <FieldInput field={f} {...rest} />
        </div>
      ))}
    </div>
  )
}

export const move = <T,>(list: T[], from: number, to: number) => (to < 0 || to >= list.length || from === to ? list : list.toSpliced(from, 1).toSpliced(to, 0, list[from]))

/** Rows that change places by dragging the grip, or with the arrow keys on it. */
export function useSortable(count: number, onMove: (from: number, to: number) => void) {
  const [dragged, setDragged] = useState<number | null>(null)
  const hint = useId()
  return {
    dragged,
    row: (index: number) => ({
      onDragOver: (e: React.DragEvent) => {
        if (dragged === null) return
        e.preventDefault()
        if (index === dragged) return
        // Past the middle of the row, so rows of different heights do not swap back and forth.
        const box = e.currentTarget.getBoundingClientRect()
        const below = e.clientY > box.top + box.height / 2
        if (index > dragged ? !below : below) return
        onMove(dragged, index)
        setDragged(index)
      },
      onDrop: (e: React.DragEvent) => e.preventDefault(),
    }),
    grip: (index: number, name: string) => ({
      role: "button",
      tabIndex: 0,
      draggable: true,
      "aria-label": `Move ${name}. Use the up and down arrow keys`,
      "aria-describedby": hint,
      title: "Drag to move",
      onDragStart: (e: React.DragEvent<HTMLElement>) => {
        const row = e.currentTarget.closest<HTMLElement>("[data-row]")
        if (row) e.dataTransfer.setDragImage(row, 12, 20)
        e.dataTransfer.effectAllowed = "move"
        e.dataTransfer.setData("text/plain", name)
        setDragged(index)
      },
      onDragEnd: () => setDragged(null),
      onKeyDown: (e: React.KeyboardEvent) => {
        const to = e.key === "ArrowUp" ? index - 1 : e.key === "ArrowDown" ? index + 1 : -1
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
        e.preventDefault()
        if (to >= 0 && to < count) onMove(index, to)
      },
    }),
  }
}

export const GRIP = "grid h-8 w-5 shrink-0 cursor-grab place-items-center rounded text-muted-foreground/60 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"

function Status({ item }: { item: AppItem }) {
  const state = showing(item, TODAY)
  const till = item.until && `Until ${formatDateShort(item.until)}`
  const text = { off: "Hidden", soon: item.from && `Starts ${formatDateShort(item.from)}`, over: item.until && `Ended ${formatDateShort(item.until)}`, on: till }[state]
  if (!text) return null
  return <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px]", state === "soon" ? "bg-sky-500/10 text-sky-700" : state === "over" ? "bg-amber-500/15 text-amber-800" : "bg-muted text-muted-foreground")}>{text}</span>
}

/** Fills a card from a treatment the clinic already sells. */
function FromCatalog({ onPick }: { onPick: (patch: Partial<AppItem>) => void }) {
  const { procedures } = useClinicSetup()
  return (
    <Select
      size="sm"
      label="Fill from the pricing catalog"
      placeholder="Search a treatment"
      searchable
      value={null}
      data={procedures.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name }))}
      onChange={(id) => {
        const p = procedures.find((x) => x.id === id)
        if (p) onPick({ title: p.name.slice(0, 40), price: p.price, was: undefined, duration: `${p.duration} mins`, tag: p.category })
      }}
    />
  )
}

function Cards({ section, design, openItem, onOpen, onChange }: { section: AppSection; design: AppDesign; openItem?: string; onOpen: (id?: string) => void; onChange: (change: (items: AppItem[]) => AppItem[]) => void }) {
  const spec = KINDS[section.kind].item!
  const { items } = section
  const sort = useSortable(items.length, (from, to) => onChange((list) => move(list, from, to)))
  const patch = (id: string, p: Partial<AppItem>) => onChange((list) => list.map((i) => (i.id === id ? { ...i, ...p } : i)))
  const live = items.filter((i) => showing(i, TODAY) === "on").length
  const remove = (item: AppItem, at: number) => {
    onChange((list) => list.filter((i) => i.id !== item.id))
    onOpen(undefined)
    toast(`${item.title || `New ${spec.one}`} deleted`, { action: { label: "Undo", onClick: () => onChange((list) => (list.some((i) => i.id === item.id) ? list : list.toSpliced(at, 0, item))) } })
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold first-letter:uppercase">
          {spec.many} <span className="font-normal text-muted-foreground">{live === items.length ? `${live} showing` : `${live} of ${items.length} showing`}</span>
        </h3>
        {!spec.fixed && (
          <Button
            variant="outline"
            size="sm"
            className="text-[13px]!"
            onClick={() => {
              const id = newId(section.kind)
              onChange((list) => [...list, newItem(section.kind, id)])
              onOpen(id)
            }}
          >
            <Plus /> Add {spec.one}
          </Button>
        )}
      </div>
      <ul className="space-y-1.5">
        {items.map((item, index) => {
          const open = openItem === item.id
          const label = item.title.trim() || `New ${spec.one}`
          const Icon = item.icon ? APP_ICONS[item.icon] : undefined
          const locked = item.id === HOME_TAB
          return (
            <li key={item.id} data-row {...sort.row(index)} className={cn("rounded-xl border bg-card", open && "border-primary/50 shadow-sm", sort.dragged === index && "opacity-40")}>
              <div className="flex items-center gap-2 py-1.5 pr-3 pl-1">
                <span {...sort.grip(index, label)} className={GRIP}>
                  <GripVertical className="size-4" />
                </span>
                <button type="button" aria-expanded={open} onClick={() => onOpen(open ? undefined : item.id)} className="flex min-h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {/* eslint-disable-next-line @next/next/no-img-element -- may be a photo just uploaded */}
                  {item.image ? <img src={item.image} alt="" className={cn("size-9 shrink-0 rounded-lg object-cover", fromRight(item.image) && "object-right")} /> : Icon && <Icon className="mx-1 size-4.5 shrink-0 text-primary" />}
                  <span className={cn("min-w-0 flex-1 truncate text-[13px] font-medium", !item.on && "text-muted-foreground")}>
                    {label} {item.accent}
                  </span>
                  <Status item={item} />
                  <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
                </button>
                <Switch size="sm" aria-label={`Show ${label}`} disabled={locked} checked={item.on} onCheckedChange={(on) => patch(item.id, { on })} />
              </div>
              {open && (
                <div className="space-y-3 border-t p-3">
                  {spec.catalog && <FromCatalog onPick={(p) => patch(item.id, p)} />}
                  <Fields fields={spec.fields} value={item as AppSection} design={design} onChange={(p) => patch(item.id, p)} />
                  <div className="flex items-center gap-1.5 border-t pt-2">
                    <Button variant="ghost" size="icon-sm" aria-label="Move up" disabled={index === 0} onClick={() => onChange((list) => move(list, index, index - 1))}>
                      <ArrowUp />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Move down" disabled={index === items.length - 1} onClick={() => onChange((list) => move(list, index, index + 1))}>
                      <ArrowDown />
                    </Button>
                    {!spec.fixed && (
                      <Button variant="ghost" size="sm" className="ml-auto text-[13px]! text-destructive hover:text-destructive" onClick={() => remove(item, index)}>
                        <Trash2 /> Delete
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function SectionEditor({ section, design, openItem, onOpen, onChange }: { section: AppSection; design: AppDesign; openItem?: string; onOpen: (id?: string) => void; onChange: (change: (s: AppSection) => AppSection) => void }) {
  const spec = KINDS[section.kind]
  return (
    <div className="space-y-4">
      {!section.on && (
        <div className="flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[13px]">
          <EyeOff className="size-4 shrink-0 text-amber-700" />
          <span className="flex-1">Patients do not see this section.</span>
          <Button size="sm" variant="outline" className="text-[13px]!" onClick={() => onChange((s) => ({ ...s, on: true }))}>
            <Check /> Show
          </Button>
        </div>
      )}
      {spec.fields.length > 0 && <Fields fields={spec.fields} value={section} design={design} onChange={(p) => onChange((s) => ({ ...s, ...p }))} />}
      {spec.item && <Cards section={section} design={design} openItem={openItem} onOpen={onOpen} onChange={(change) => onChange((s) => ({ ...s, items: change(s.items) }))} />}
    </div>
  )
}
