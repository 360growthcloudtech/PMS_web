"use client"

// The building blocks of the dashboard: small cards that each open their module.
import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { ArrowUpRight, X } from "lucide-react"
import { TONES } from "@/components/workbench"
import { formatPercent } from "@/lib/format"
import { cn } from "@/lib/utils"

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"

/** One part of the page, with a name to find it by while scrolling. */
export function Part({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">{children}</div>
    </section>
  )
}

/** The heading opens the module the numbers come from, when there is one. */
export function Tile({ id, icon: Icon, tone = "blue", title, note, href, className, children }: { id?: string; icon: LucideIcon; tone?: keyof typeof TONES; title: string; note?: React.ReactNode; href?: string; className?: string; children: React.ReactNode }) {
  const look = "flex min-h-14 shrink-0 items-center gap-3 border-b px-4 py-2"
  const heading = (
    <>
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", TONES[tone])}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <h3 className="truncate text-[15px] leading-tight font-semibold">{title}</h3>
        {note && <span className="block truncate text-xs text-muted-foreground">{note}</span>}
      </span>
    </>
  )
  return (
    <article id={id} aria-label={title} className={cn("flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs", className)}>
      {href ? (
        <Link href={href} className={cn("group transition-colors hover:bg-primary/5", look, FOCUS)}>
          {heading}
          <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" aria-hidden />
        </Link>
      ) : (
        <div className={look}>{heading}</div>
      )}
      <div className="flex flex-1 flex-col gap-4 p-4">{children}</div>
    </article>
  )
}

export function FilterChip({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <button type="button" onClick={onClear} className={cn("flex h-[30px] items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs! font-medium! text-primary-foreground hover:bg-primary/85", FOCUS)}>
      {children}
      <X className="size-3.5" aria-label="Remove filter" />
    </button>
  )
}

export interface BarRow {
  id: string
  label: string
  value: number
  /** Said under the name. */
  detail: string
}

/** Bars to compare; choosing one filters the whole dashboard by it. */
export function BarRows({ label, rows, chosen, onChoose, format }: { label: string; rows: BarRow[]; chosen: (id: string) => boolean | undefined; onChoose: (id: string) => void; format: (value: number) => string }) {
  const most = Math.max(1, ...rows.map((r) => r.value))
  if (!rows.length) return <Nothing>No bills in these days</Nothing>
  return (
    <div role="group" aria-label={label} className="-m-2 flex flex-1 flex-col justify-between gap-0.5">
      {rows.map((r) => {
        const on = chosen(r.id)
        return (
          <button key={r.id} type="button" aria-pressed={!!on} onClick={() => onChoose(r.id)} className={cn("flex min-h-12 items-center gap-3 rounded-lg px-2 py-1 text-left transition-[background-color,opacity] hover:bg-muted", FOCUS, on && "bg-primary/10", on === false && "opacity-50 hover:opacity-100")}>
            <span className="w-[42%] shrink-0 leading-tight">
              <span className="block truncate text-sm font-medium">{r.label}</span>
              <span className="block truncate text-xs text-muted-foreground">{r.detail}</span>
            </span>
            <span className="h-3.5 min-w-0 flex-1">
              <span className="block h-full min-w-0.5 rounded-r bg-[#257de0] transition-[width] duration-500 dark:bg-[#338ced]" style={{ width: `${(r.value / most) * 100}%` }} />
            </span>
            <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums">{format(r.value)}</span>
          </button>
        )
      })}
    </div>
  )
}

export const SLOTS = ["bg-[#257de0] dark:bg-[#338ced]", "bg-[#f47230] dark:bg-[#e76624]", "bg-[#00b894] dark:bg-[#00a888]", "bg-[#f2a600] dark:bg-[#d28e05]"]

/** One bar cut into shares, each named with its number underneath. */
export function Split({ label, items, format, className }: { label: string; items: { label: string; value: number }[]; format?: (value: number) => string; className?: string }) {
  const total = items.reduce((n, i) => n + i.value, 0)
  return (
    <div role="group" aria-label={label} className={cn("space-y-2", className)}>
      <div className="flex h-3 gap-0.5" aria-hidden>
        {total ? items.map((i, n) => i.value > 0 && <span key={i.label} title={`${i.label}: ${formatPercent(i.value / total)}`} className={cn("h-full rounded-[2px] transition-[flex-grow] duration-500", SLOTS[n])} style={{ flexGrow: i.value, flexBasis: 0 }} />) : <span className="h-full flex-1 rounded-[2px] bg-muted" />}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        {items.map((i, n) => (
          <li key={i.label} className="flex items-center gap-1.5 whitespace-nowrap text-muted-foreground">
            <span className={cn("size-2.5 rounded-[2px]", SLOTS[n])} aria-hidden />
            {i.label}
            <span className="font-medium text-foreground tabular-nums">{format ? format(i.value) : formatPercent(total ? i.value / total : 0)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A share of a whole: its name and number, and a bar under them. */
export function Share({ label, value, of, text, title, warn }: { label: string; value: number; of: number; text: string; title?: string; warn?: boolean }) {
  return (
    <div title={title} className="space-y-1.5">
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate text-muted-foreground">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{text}</span>
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-[width] duration-500", warn ? "bg-amber-500" : "bg-[#257de0] dark:bg-[#338ced]")} style={{ width: `${of ? Math.min(100, (value / of) * 100) : 0}%` }} />
      </div>
    </div>
  )
}

export function Rows({ label, rows }: { label: string; rows: { id: string; href: string; name: string; note?: string; value: React.ReactNode }[] }) {
  return (
    <div>
      <h4 className="mb-1 text-xs font-medium text-muted-foreground">{label}</h4>
      <ul className="-mx-2">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={r.href} className={cn("flex min-h-11 items-center gap-3 rounded-lg px-2 py-1 hover:bg-muted", FOCUS)}>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium">{r.name}</span>
                {r.note && <span className="block truncate text-xs text-muted-foreground">{r.note}</span>}
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{r.value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The number a tile is about, with smaller ones beside it. */
export function Headline({ value, label, side }: { value: React.ReactNode; label: string; side?: { value: React.ReactNode; label: string }[] }) {
  return (
    <div className="flex items-end gap-5">
      <p className="min-w-0 flex-1">
        <span className="block text-3xl leading-tight font-semibold tabular-nums">{value}</span>
        <span className="block truncate text-[13px] text-muted-foreground">{label}</span>
      </p>
      {side?.map((s) => (
        <p key={s.label} className="shrink-0 text-right">
          <span className="block text-lg leading-tight font-semibold tabular-nums">{s.value}</span>
          <span className="block text-[13px] text-muted-foreground">{s.label}</span>
        </p>
      ))}
    </div>
  )
}

export function Nothing({ children }: { children: React.ReactNode }) {
  return <p className="grid flex-1 place-items-center p-4 text-center text-sm text-muted-foreground">{children}</p>
}
