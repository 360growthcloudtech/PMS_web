"use client"

import { useState } from "react"
import { Checkbox, TextInput } from "@mantine/core"
import type { LucideIcon } from "lucide-react"
import { MapPin, Minus, Plus, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TONES } from "@/components/workbench"
import { act } from "@/lib/act"
import type { Branch, InBranchRequest } from "@/lib/api/clinic"
import { cn } from "@/lib/utils"

export interface BoardItem {
  id: string
  name: string
  sub: string
  /** The branches it is in. */
  branchIds: string[]
  /** How many of it a branch has, where that matters. */
  counts?: Record<string, number>
  /** It has to stay in at least one branch. */
  needsOne?: boolean
  /** It is in one branch at a time: put in another, it moves there. */
  onlyOne?: boolean
  /** In front of the name: a photo, or else an icon or two letters. */
  avatar?: { photo?: string; icon?: LucideIcon; text?: string; tone: keyof typeof TONES }
  /** Something to notice about it, such as "On leave". */
  note?: string
  /** Why it cannot be put in a branch now. Shown on its card. */
  locked?: string
}

const canLeave = (item: BoardItem) => !item.needsOne || item.branchIds.length > 1
const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`

/** A column of the board. Its cards scroll inside it. */
const COLUMN = "flex min-h-0 max-w-xl min-w-60 flex-1 snap-start flex-col overflow-hidden rounded-xl border border-transparent bg-secondary/70 transition-colors"
const CARD = "cursor-grab rounded-xl border bg-card p-3 text-[13px] shadow-xs transition-[border-color,box-shadow,opacity] hover:border-primary/40 hover:shadow-md active:cursor-grabbing"

/**
 * On the left the master list of everything the clinic has, on the right a column for every branch.
 * From the list a card is added to a branch, between branches it moves, and back on the list it leaves the branch.
 * Without dragging: tick cards and press Add in a branch.
 */
export function BranchBoard({ title, icon: Icon, words, items, branches, onSet, onCount, add, actions }: { title: string; /** Shown on every card. */ icon?: LucideIcon; /** One and many, such as "room" and "rooms". */ words: [string, string]; items: BoardItem[]; branches: Branch[]; onSet: (request: InBranchRequest) => Promise<void>; onCount?: (id: string, branchId: string, count: number) => Promise<void>; /** The button that makes a new item. */ add?: React.ReactNode; /** Buttons beside an item of the master list. */ actions?: (item: BoardItem) => React.ReactNode }) {
  const [search, setSearch] = useState("")
  const [ticked, setTicked] = useState<string[]>([])
  const [drag, setDrag] = useState<{ ids: string[]; /** The branch it is dragged out of. */ from?: string } | null>(null)
  /** A branch, or "all" for the master list. */
  const [over, setOver] = useState<string | null>(null)
  const open = branches.filter((b) => b.isOpen)
  const text = search.trim().toLowerCase()
  const shown = items.filter((i) => `${i.name} ${i.sub}`.toLowerCase().includes(text))
  // Something ticked may have been deleted meanwhile.
  const chosen = ticked.filter((id) => items.some((i) => i.id === id))
  const free = shown.filter((i) => !i.locked)
  const allTicked = free.length > 0 && free.every((i) => chosen.includes(i.id))
  const missingIn = (branch: Branch, ids: string[]) => items.filter((i) => ids.includes(i.id) && !i.branchIds.includes(branch.id))
  const nameOf = (list: BoardItem[]) => (list.length === 1 ? list[0].name : count(list.length, words))

  const put = (branch: Branch, ids: string[]) => {
    const missing = missingIn(branch, ids)
    setTicked([])
    if (missing.length) void act(onSet({ branchId: branch.id, ids: missing.map((i) => i.id), isHere: true }), `${nameOf(missing)} ${missing.every((i) => i.onlyOne) ? "moved" : "added"} to ${branch.name}`)
  }

  const stop = () => {
    setDrag(null)
    setOver(null)
  }
  const draggable = (ids: string[], from?: string) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = from ? "move" : "copy"
      e.dataTransfer.setData("text/plain", items.filter((i) => ids.includes(i.id)).map((i) => i.name).join(", "))
      setDrag({ ids, from })
    },
    onDragEnd: stop,
  })
  const droppable = (id: string, takes: boolean, onDrop: () => void) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!takes) return
      e.preventDefault()
      e.dataTransfer.dropEffect = drag?.from ? ("move" as const) : ("copy" as const)
      setOver(id)
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null)
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      if (takes) onDrop()
      stop()
    },
  })

  const takeOut = (branch: Branch, item: BoardItem) => void act(onSet({ branchId: branch.id, ids: [item.id], isHere: false }), `${item.name} taken out of ${branch.name}`)
  /** Added first and taken out last, so that a failure in between loses nothing. */
  const move = (item: BoardItem, from: Branch, to: Branch) => {
    const work = async () => {
      await onSet({ branchId: to.id, ids: [item.id], isHere: true })
      const many = item.counts?.[from.id] ?? 1
      if (onCount && many > 1) await onCount(item.id, to.id, many)
      // Who can be only in one has left the other already.
      if (!item.onlyOne) await onSet({ branchId: from.id, ids: [item.id], isHere: false })
    }
    void act(work(), `${item.name} moved to ${to.name}`)
  }

  const from = open.find((b) => b.id === drag?.from)
  const leaving = from && items.find((i) => i.id === drag?.ids[0] && canLeave(i))
  const columnClass = (id: string, takes: boolean) => cn(COLUMN, takes && "border-dashed border-primary/50", over === id && "border-solid border-primary bg-primary/10")

  return (
    <div className="flex min-h-0 flex-1 gap-4 max-lg:flex-col">
      <section aria-label={title} className={cn("flex min-h-0 shrink-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-md transition-colors max-lg:h-[60dvh] lg:w-88", leaving && "border-dashed border-primary/50", over === "all" && "border-solid border-primary bg-primary/10")} {...droppable("all", !!leaving, () => from && leaving && takeOut(from, leaving))}>
        <header className="flex shrink-0 items-center gap-3 bg-linear-to-br from-primary to-sidebar px-4 py-3 text-white">
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <span className="truncate">{title}</span>
              <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-white/20 px-1.5 text-xs font-medium tabular-nums">{items.length}</span>
            </h2>
            <p className="truncate text-xs text-white/75">Master list. Drag a card into a branch</p>
          </div>
          {add}
        </header>
        <div className="flex shrink-0 items-center gap-3 border-b py-2.5 pr-3 pl-[1.3125rem]">
          <Checkbox size="xs" aria-label="Choose all" checked={allTicked} indeterminate={!allTicked && chosen.length > 0} disabled={!free.length} onChange={() => setTicked(allTicked ? chosen.filter((id) => !free.some((i) => i.id === id)) : [...new Set([...chosen, ...free.map((i) => i.id)])])} />
          <TextInput size="xs" className="flex-1" aria-label={`Search ${words[1]}`} placeholder="Search…" leftSection={<Search className="size-3.5" />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
        </div>
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
          {shown.map((item) => {
            const isTicked = chosen.includes(item.id)
            const places = open.filter((b) => item.branchIds.includes(b.id))
            return (
              <li key={item.id} {...(item.locked ? {} : draggable(isTicked ? chosen : [item.id]))} className={cn(CARD, item.locked && "cursor-default active:cursor-default", isTicked && "border-primary/60 bg-primary/5", drag && !drag.from && drag.ids.includes(item.id) && "opacity-50")}>
                <div className="flex min-h-6 items-center gap-2.5">
                  <Checkbox size="xs" aria-label={`Choose ${item.name}`} disabled={!!item.locked} checked={isTicked} onChange={() => setTicked(isTicked ? chosen.filter((id) => id !== item.id) : [...chosen, item.id])} />
                  <Avatar of={item} />
                  <span className="min-w-0 flex-1 font-medium break-words">{item.name}</span>
                  {actions && <span className="flex shrink-0 gap-0.5 text-muted-foreground">{actions(item)}</span>}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {item.sub && <Tag icon={Icon}>{item.sub}</Tag>}
                  {item.note && <Tag className="bg-amber-500/10 text-amber-700 dark:text-amber-300">{item.note}</Tag>}
                  {item.locked ? (
                    <Tag>{item.locked}</Tag>
                  ) : places.length ? (
                    <>
                      {places.slice(0, places.length > MOST_TAGS ? MOST_TAGS - 1 : MOST_TAGS).map((b) => (
                        <Tag key={b.id} icon={MapPin} className="bg-primary/10 text-primary">
                          {b.name}
                        </Tag>
                      ))}
                      {places.length > MOST_TAGS && (
                        <Tag className="bg-primary/10 text-primary" title={places.map((b) => b.name).join(", ")}>
                          {`${places.length - MOST_TAGS + 1} more`}
                        </Tag>
                      )}
                    </>
                  ) : (
                    <Tag className="bg-amber-500/10 text-amber-700 dark:text-amber-300">Not in any branch</Tag>
                  )}
                </div>
              </li>
            )
          })}
          {!shown.length && <li className="p-6 text-center text-[13px] text-muted-foreground">{text ? "Nothing found" : `No ${words[1]} yet`}</li>}
        </ul>
        {leaving && <DropHere isOver={over === "all"}>Drop to take out of {from.name}</DropHere>}
        {chosen.length > 0 && !drag && (
          <footer className="flex shrink-0 items-center gap-2 border-t px-3 py-2">
            <p className="min-w-0 flex-1 text-xs text-muted-foreground" aria-live="polite">
              <span className="font-semibold text-foreground">{chosen.length} chosen.</span> Drag them, or press Add in a branch
            </p>
            <Button variant="ghost" size="sm" className="text-[13px]!" onClick={() => setTicked([])}>
              Clear
            </Button>
          </footer>
        )}
      </section>

      <section aria-label="Branches" className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-dashed border-foreground/15 p-3 max-lg:h-[70dvh]">
        <header className="flex shrink-0 items-baseline gap-2 px-1 pb-2.5">
          <h2 className="text-sm font-semibold">Branches</h2>
          <p className="truncate text-xs text-muted-foreground">{count(open.length, ["branch", "branches"])}. Drag a card to another one to move it</p>
        </header>
        <div className="flex min-h-0 flex-1 snap-x gap-3 overflow-x-auto pb-1">
          {open.map((b) => {
            const here = items.filter((i) => i.branchIds.includes(b.id))
            const total = here.reduce((sum, i) => sum + (i.counts?.[b.id] ?? 1), 0)
            const arriving = missingIn(b, drag?.ids ?? [])
            const takes = arriving.length > 0
            const missing = missingIn(b, chosen)
            return (
              <section key={b.id} aria-label={b.name} className={columnClass(b.id, takes)} {...droppable(b.id, takes, () => (from ? move(arriving[0], from, b) : put(b, drag?.ids ?? [])))}>
                <ColumnHeader icon={MapPin} name={b.name} total={total}>
                  {missing.length > 0 && (
                    <Button size="sm" className="text-[13px]!" aria-label={`Add ${missing.length} to ${b.name}`} onClick={() => put(b, chosen)}>
                      <Plus /> Add {missing.length}
                    </Button>
                  )}
                </ColumnHeader>
                <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pt-0.5 pb-2">
                  {here.map((item) => (
                    <li key={item.id} {...draggable([item.id], b.id)} className={cn(CARD, drag?.from === b.id && drag.ids.includes(item.id) && "opacity-50")}>
                      <div className="flex min-h-6 items-center gap-2.5">
                        <Avatar of={item} />
                        <span className="min-w-0 flex-1 font-medium break-words">{item.name}</span>
                        {canLeave(item) && (
                          <Button variant="ghost" size="icon-xs" className="text-muted-foreground hover:text-destructive" title={`Take out of ${b.name}`} aria-label={`Take ${item.name} out of ${b.name}`} onClick={() => takeOut(b, item)}>
                            <X />
                          </Button>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {item.sub && <Tag icon={Icon}>{item.sub}</Tag>}
                        {item.note && <Tag className="bg-amber-500/10 text-amber-700 dark:text-amber-300">{item.note}</Tag>}
                        {onCount && (
                          <span className="ml-auto">
                            <Counter name={`${item.name} in ${b.name}`} value={item.counts?.[b.id] ?? 1} onChange={(n) => onCount(item.id, b.id, n)} />
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                  {!here.length && !takes && <li className="rounded-xl border border-dashed border-foreground/20 p-6 text-center text-[13px] text-muted-foreground">Drag {words[1]} here</li>}
                </ul>
                {takes && <DropHere isOver={over === b.id}>{from || arriving.every((i) => i.onlyOne) ? "Drop to move here" : "Drop to add here"}</DropHere>}
              </section>
            )
          })}
        </div>
      </section>
    </div>
  )
}

/** The branches named on a card before it says "2 more". */
const MOST_TAGS = 3

function Avatar({ of: { avatar } }: { of: BoardItem }) {
  if (!avatar) return null
  const { photo, icon: Icon, text, tone } = avatar
  return (
    <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg text-xs font-semibold", TONES[tone])}>
      {/* eslint-disable-next-line @next/next/no-img-element -- comes from the photo storage, already small */}
      {photo ? <img src={photo} alt="" loading="lazy" draggable={false} className="size-full object-cover" /> : Icon ? <Icon className="size-4" /> : text}
    </span>
  )
}

function ColumnHeader({ icon: Icon, name, total, children }: { icon?: LucideIcon; name: string; total: number; children?: React.ReactNode }) {
  return (
    <header className="flex min-h-13 shrink-0 items-center gap-2 px-3 py-2">
      {Icon && <Icon className="size-4 shrink-0 text-primary" aria-hidden />}
      <h2 className="truncate text-sm font-semibold">{name}</h2>
      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-foreground/10 px-1.5 text-xs font-medium tabular-nums">{total}</span>
      <span className="ml-auto shrink-0">{children}</span>
    </header>
  )
}

/** Always in sight while something is dragged that the column can take. */
function DropHere({ isOver, children }: { isOver: boolean; children: React.ReactNode }) {
  return <p className={cn("m-2 mt-0 shrink-0 rounded-xl border border-dashed border-primary/50 p-4 text-center text-[13px] font-medium text-primary", isOver && "border-solid border-primary bg-primary/10")}>{children}</p>
}

function Tag({ icon: Icon, title, className, children }: { icon?: LucideIcon; title?: string; className?: string; children: React.ReactNode }) {
  return (
    <span title={title} className={cn("inline-flex h-5.5 max-w-full items-center gap-1 rounded-md bg-muted px-1.5 text-xs text-muted-foreground", className)}>
      {Icon && <Icon className="size-3 shrink-0" aria-hidden />}
      <span className="truncate">{children}</span>
    </span>
  )
}

/** Most rooms of one kind in a branch. The backend allows no more. */
const MOST = 50

function Counter({ name, value, onChange }: { name: string; value: number; onChange: (value: number) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const set = async (next: number) => {
    setBusy(true)
    await act(onChange(next), `${name}: ${next}`)
    setBusy(false)
  }
  return (
    <span role="group" aria-label={`How many ${name}`} className="flex items-center rounded-lg border bg-card">
      <Button variant="ghost" size="icon-sm" title="One less" aria-label={`One less ${name}`} disabled={busy || value <= 1} onClick={() => void set(value - 1)}>
        <Minus />
      </Button>
      <span className="w-7 text-center font-medium tabular-nums">{value}</span>
      <Button variant="ghost" size="icon-sm" title="One more" aria-label={`One more ${name}`} disabled={busy || value >= MOST} onClick={() => void set(value + 1)}>
        <Plus />
      </Button>
    </span>
  )
}
