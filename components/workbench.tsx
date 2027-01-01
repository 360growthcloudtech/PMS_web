"use client"

// Shared pieces of the one-screen Utility pages.
import { useState } from "react"
import type { LucideIcon } from "lucide-react"
import { ArrowRight, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { Tip } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

/** On a desktop the page is exactly one screen, and its parts scroll inside. */
export function OneScreen({ title, wide, children }: { title: string; /** Three columns: they need a wide screen, below it the page scrolls. */ wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-3 md:-my-2", wide ? "xl:h-[calc(100dvh-6.5rem-var(--sub-header,0px))] xl:min-h-[440px]" : "lg:h-[calc(100dvh-6.5rem-var(--sub-header,0px))] lg:min-h-[440px]")}>
      <h1 className="sr-only">{title}</h1>
      {children}
    </div>
  )
}

export const TONES = {
  blue: "bg-primary/10 text-primary",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  sky: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  teal: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
}

/** A picture, or an icon on its colour while there is none. */
function Face({ icon: Icon, tone, photo, className }: { icon: LucideIcon; tone: keyof typeof TONES; photo?: string; className?: string }) {
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg", TONES[tone], className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- comes from the photo storage, already small */}
      {photo ? <img src={photo} alt="" loading="lazy" className="size-full object-cover" /> : <Icon className="size-4" aria-hidden />}
    </span>
  )
}

export interface Stat<T extends string> {
  id: T
  label: string
  value: React.ReactNode
  hint: string
  icon: LucideIcon
  tone: keyof typeof TONES
  /** Shown in place of the icon. */
  photo?: string
  /** Makes the tile a searchable list of these instead of a filter itself. */
  more?: Stat<T>[]
}

const tileClass = (on: boolean) => cn("flex h-11 min-w-28 flex-1 items-center gap-2 rounded-xl px-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset", on && "bg-primary/10 ring-1 ring-primary/40 ring-inset hover:bg-primary/10")

function TileBody<T extends string>({ stat: { icon, tone, photo, value, label } }: { stat: Stat<T> }) {
  return (
    <>
      <Face icon={icon} tone={tone} photo={photo} />
      <span className="min-w-0">
        <span className="block text-base leading-tight font-semibold tabular-nums">{value}</span>
        <span className="block truncate text-xs text-muted-foreground">{label}</span>
      </span>
    </>
  )
}

/** The tile for everything that has no tile of its own; it shows the one chosen from it. */
function MoreTile<T extends string>({ stat, value, onChange }: { stat: Stat<T>; value: T; onChange: (id: T) => void }) {
  const [open, setOpen] = useState(false)
  const chosen = stat.more!.find((s) => s.id === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" title={stat.hint} aria-pressed={!!chosen} className={tileClass(!!chosen)}>
          <TileBody stat={chosen ?? stat} />
          <ChevronDown className="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-0">
        <Command>
          <CommandInput placeholder="Search…" />
          <CommandList>
            <CommandEmpty>Nothing found</CommandEmpty>
            <CommandGroup>
              {stat.more!.map(({ id, label, value: count, icon, tone, photo }) => (
                <CommandItem
                  key={id}
                  value={label}
                  data-checked={id === value}
                  onSelect={() => {
                    onChange(id)
                    setOpen(false)
                  }}
                >
                  <Face icon={icon} tone={tone} photo={photo} className="size-7" />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/** Counts that also filter the list below. */
export function StatStrip<T extends string>({ label, stats, value, onChange }: { label: string; stats: Stat<T>[]; value: T; onChange: (id: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-1 gap-1 overflow-x-auto rounded-2xl border bg-card p-1 shadow-xs max-xl:basis-full">
      {stats.map((stat) =>
        stat.more ? (
          <MoreTile key={stat.id} stat={stat} value={value} onChange={onChange} />
        ) : (
          <Tip key={stat.id} label={stat.hint} side="bottom">
            <button type="button" aria-pressed={value === stat.id} onClick={() => onChange(stat.id)} className={tileClass(value === stat.id)}>
              <TileBody stat={stat} />
            </button>
          </Tip>
        )
      )}
    </div>
  )
}

/** `main` is the one thing people come to the page for. */
export function BigButton({ icon: Icon, main, children, onClick }: { icon: LucideIcon; main?: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex h-13 shrink-0 items-center gap-2.5 rounded-2xl py-2 pr-4 pl-2 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px",
        main ? "bg-linear-to-br from-primary to-sidebar text-white shadow-sm hover:shadow-lg hover:shadow-primary/25" : "border bg-card shadow-xs hover:border-primary/40 hover:shadow-md"
      )}
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", main ? "bg-chart-3 text-slate-900 transition-transform duration-300 group-hover:scale-105" : "bg-primary/10 text-primary")}>
        <Icon className="size-[18px]" />
      </span>
      <span className="text-sm font-semibold">{children}</span>
      {main && <ArrowRight className="size-4 text-white/75 transition-transform duration-300 group-hover:translate-x-1" />}
    </button>
  )
}

/** A card with a fixed header (and footer) whose content scrolls. */
export function Pane({ icon, tone = "blue", photo, title, note, actions, footer, className, bodyClassName, children }: { icon?: LucideIcon; tone?: keyof typeof TONES; /** Shown in place of the icon, a little bigger. */ photo?: string; title: React.ReactNode; note?: React.ReactNode; actions?: React.ReactNode; footer?: React.ReactNode; className?: string; bodyClassName?: string; children: React.ReactNode }) {
  return (
    <section className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs", className)}>
      <header className="flex min-h-13 shrink-0 flex-wrap items-center gap-x-2.5 gap-y-2 border-b px-3 py-2">
        {icon && <Face icon={icon} tone={tone} photo={photo} className={photo && "size-11"} />}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm leading-tight font-semibold">{title}</h2>
          {note && <p className="truncate text-xs text-muted-foreground">{note}</p>}
        </div>
        {actions}
      </header>
      <div className={cn("min-h-0 flex-1 overflow-y-auto p-3", bodyClassName)}>{children}</div>
      {footer && <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t px-3 py-2">{footer}</footer>}
    </section>
  )
}

export function Segments<T extends string>({ label, options, value, onChange, className }: { label: string; options: readonly { value: T; label: React.ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("flex w-fit shrink-0 rounded-lg border bg-card p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("h-[26px] rounded-md px-2.5 text-[13px]! whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", value === o.value && "bg-primary font-medium! text-primary-foreground hover:text-primary-foreground")}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SwitchRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-[13px]">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <Switch size="sm" checked={checked} onCheckedChange={onChange} />
    </label>
  )
}

/** Buttons that drop a name like {patient} into the text field last used. */
export function PlaceholderChips({ items, onInsert }: { items: { key: string; label: string }[]; onInsert: (token: string) => void }) {
  return (
    <div role="group" aria-label="Fill in automatically" className="flex flex-wrap gap-1.5">
      {items.map((p) => (
        <button
          key={p.key}
          type="button"
          title={`Add {${p.key}}`}
          // Keeps the cursor in the text field.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(`{${p.key}}`)}
          className="rounded-full border border-dashed border-primary/40 bg-primary/5 px-2 py-0.5 text-xs! text-primary outline-none hover:border-solid hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring"
        >
          + {p.label}
        </button>
      ))}
    </div>
  )
}

/** Puts `token` at the cursor of a field, or at the end. */
export function insertAt(field: HTMLTextAreaElement | HTMLInputElement | null, value: string, token: string) {
  const at = field?.selectionStart ?? value.length
  const end = field?.selectionEnd ?? at
  requestAnimationFrame(() => {
    field?.focus()
    field?.setSelectionRange(at + token.length, at + token.length)
  })
  return value.slice(0, at) + token + value.slice(end)
}

/** Unsaved edits, kept per item so moving between items loses nothing. */
export function useDrafts<T extends { id: string }>(saved: T[]) {
  const [drafts, setDrafts] = useState<Record<string, T>>({})
  return {
    /** Saved items with their edits, then new ones not saved yet. */
    list: [...saved.map((s) => drafts[s.id] ?? s), ...Object.values(drafts).filter((d) => !saved.some((s) => s.id === d.id))],
    isDirty: (id: string) => id in drafts,
    edit: (item: T) => setDrafts((d) => ({ ...d, [item.id]: item })),
    drop: (id: string) => setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== id))),
  }
}

export function SaveBar({ dirty, busy, problem, idle, onSave, onDiscard }: { dirty: boolean; /** Being saved right now. */ busy?: boolean; problem?: string; idle: string; onSave: () => void; onDiscard: () => void }) {
  return (
    <>
      <p className="min-w-0 flex-1 text-xs text-muted-foreground" aria-live="polite">
        {dirty ? problem || "You have unsaved changes" : idle}
      </p>
      <Button variant="outline" size="sm" className="text-[13px]!" disabled={!dirty || busy} onClick={onDiscard}>
        Discard
      </Button>
      <Button size="sm" className="text-[13px]!" disabled={!dirty || busy || !!problem} onClick={onSave}>
        Save changes
      </Button>
    </>
  )
}
