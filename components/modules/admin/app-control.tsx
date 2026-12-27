"use client"

import { useState } from "react"
import {
  Building2,
  Check,
  CircleHelp,
  Flame,
  GalleryHorizontalEnd,
  GripVertical,
  Headset,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  ListChecks,
  Megaphone,
  MessageSquareQuote,
  Package,
  Palette,
  PanelBottom,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkle,
  SplitSquareHorizontal,
  Stethoscope,
  Trash2,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import { GRIP, move, SectionEditor, useSortable } from "@/components/modules/admin/app-editor"
import { AppPreview } from "@/components/modules/admin/app-preview"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Switch } from "@/components/ui/switch"
import { Tip } from "@/components/ui/tooltip"
import { discardDesign, editDesign, saveDesign, useAppDesign } from "@/components/use-app-design"
import { newId } from "@/components/use-clinic-setup"
import { OneScreen, Pane, SaveBar, Segments } from "@/components/workbench"
import { APP_DESIGN, COLOURS, KINDS, newSection, problemIn, showing, type AppDesign, type AppSection, type SectionKind } from "@/lib/app-design"
import { TODAY } from "@/lib/data"
import { cn } from "@/lib/utils"

const ICONS: Record<SectionKind, LucideIcon> = {
  top: Search,
  hero: GalleryHorizontalEnd,
  categories: LayoutGrid,
  strip: Megaphone,
  booked: Flame,
  concerns: ListChecks,
  photo: ImageIcon,
  doctors: Stethoscope,
  assurances: ShieldCheck,
  videos: Play,
  packages: Package,
  results: SplitSquareHorizontal,
  voices: MessageSquareQuote,
  faq: CircleHelp,
  message: Images,
  clinics: Building2,
  support: Headset,
  signoff: Sparkle,
  tabs: PanelBottom,
}
const EXTRAS = (Object.keys(KINDS) as SectionKind[]).filter((k) => KINDS[k].extra)

/** Colours and corners, listed with the sections. */
const LOOK = "look"
type View = "sections" | "edit" | "phone"

function noteOf(s: AppSection) {
  const state = showing(s, TODAY)
  if (state !== "on") return { off: "Hidden", soon: "Not started yet", over: "Ended" }[state]
  const cards = KINDS[s.kind].item
  if (!cards) return [s.title, s.accent].filter(Boolean).join(" ")
  const live = s.items.filter((i) => showing(i, TODAY) === "on").length
  return `${live} ${live === 1 ? cards.one : cards.many}`
}

function SectionRow({ section, on, grip, onSelect, onToggle }: { section: AppSection; on: boolean; grip?: React.ReactNode; onSelect: () => void; onToggle: (on: boolean) => void }) {
  const { label, always } = KINDS[section.kind]
  const Icon = ICONS[section.kind]
  return (
    <div className={cn("flex items-center gap-1 rounded-xl pr-2.5 transition-colors hover:bg-muted", on && "bg-primary/10 ring-1 ring-primary/40 ring-inset hover:bg-primary/10")}>
      {grip ?? <span className="w-5 shrink-0" />}
      <button type="button" aria-pressed={on} onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", section.on ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
          <Icon className="size-4" />
        </span>
        <span className="min-w-0">
          <span className={cn("block truncate text-[13px] leading-tight font-medium", !section.on && "text-muted-foreground")}>{label}</span>
          <span className="block truncate text-xs text-muted-foreground">{noteOf(section)}</span>
        </span>
      </button>
      {!always && <Switch size="sm" aria-label={`Show ${label}`} checked={section.on} onCheckedChange={onToggle} />}
    </div>
  )
}

function LookEditor({ design }: { design: AppDesign }) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h3 className="text-[13px] font-semibold">Main colour</h3>
        <div role="group" aria-label="Main colour" className="grid grid-cols-2 gap-2">
          {COLOURS.map((c) => {
            const on = design.colour === c.main
            return (
              <button key={c.main} type="button" aria-pressed={on} onClick={() => editDesign((d) => ({ ...d, colour: c.main }))} className={cn("flex h-12 items-center gap-2.5 rounded-xl border px-2.5 text-[13px]! outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50", on && "border-primary bg-primary/10 font-medium!")}>
                <span className="grid size-7 place-items-center rounded-full text-white" style={{ background: `linear-gradient(135deg, ${c.main} 50%, ${c.dark} 50%)` }}>
                  {on && <Check className="size-4" />}
                </span>
                {c.name}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground">Used for buttons, links and the chosen tab.</p>
      </div>
      <div className="space-y-2">
        <h3 className="text-[13px] font-semibold">Corners of photos and cards</h3>
        <div role="group" aria-label="Corners" className="grid grid-cols-3 gap-2">
          {(["20", "12", "6"] as const).map((r, i) => (
            <button key={r} type="button" aria-pressed={design.corners === r} onClick={() => editDesign((d) => ({ ...d, corners: r }))} className={cn("flex flex-col items-center gap-2 rounded-xl border p-3 text-xs! outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50", design.corners === r && "border-primary bg-primary/10 font-medium! text-primary")}>
              <span className="h-10 w-14 border-2 border-current bg-primary/10" style={{ borderRadius: Number(r) * 0.8 }} />
              {["Round", "Soft", "Square"][i]}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function AppControlModule() {
  const { saved, draft } = useAppDesign()
  const design = draft ?? saved
  const [chosen, setChosen] = useState("hero")
  const [openItem, setOpenItem] = useState<string>()
  const [view, setView] = useState<View>("sections")

  const section = design.sections.find((s) => s.id === chosen)
  // Its section may be gone after "Discard".
  const selected = section || chosen === LOOK ? chosen : "hero"
  const current = section ?? design.sections.find((s) => s.id === selected)
  const problem = problemIn(design)

  const select = (id: string, item?: string) => {
    if (id !== selected || item) setOpenItem(item)
    setChosen(id)
  }
  const editSection = (id: string, change: (s: AppSection) => AppSection) => editDesign((d) => ({ ...d, sections: d.sections.map((s) => (s.id === id ? change(s) : s)) }))

  const body = design.sections.filter((s) => !KINDS[s.kind].pinned)
  const at = (kind: SectionKind) => design.sections.find((s) => s.kind === kind)!
  const reorder = (change: (list: AppSection[]) => AppSection[]) =>
    editDesign((d) => {
      const pinned = (k: SectionKind) => d.sections.filter((s) => s.kind === k)
      return { ...d, sections: [...pinned("top"), ...pinned("hero"), ...change(d.sections.filter((s) => !KINDS[s.kind].pinned)), ...pinned("tabs")] }
    })
  const sort = useSortable(body.length, (from, to) => reorder((list) => move(list, from, to)))

  const add = (kind: SectionKind) => {
    const id = newId(kind)
    // Below the section being edited, or first.
    reorder((list) => list.toSpliced(list.findIndex((s) => s.id === selected) + 1, 0, newSection(kind, id)))
    setChosen(id)
    setOpenItem(undefined)
    setView("edit")
  }
  const remove = (s: AppSection) => {
    const index = body.findIndex((x) => x.id === s.id)
    reorder((list) => list.filter((x) => x.id !== s.id))
    setChosen(body[index - 1]?.id ?? "hero")
    toast(`${KINDS[s.kind].label} deleted`, { action: { label: "Undo", onClick: () => reorder((list) => (list.some((x) => x.id === s.id) ? list : list.toSpliced(index, 0, s))) } })
  }

  const row = (s: AppSection, grip?: React.ReactNode) => (
    <SectionRow
      section={s}
      on={selected === s.id}
      grip={grip}
      onSelect={() => {
        select(s.id)
        setView("edit")
      }}
      onToggle={(on) => {
        editSection(s.id, (x) => ({ ...x, on }))
        select(s.id)
      }}
    />
  )
  const pane = (v: View) => cn("xl:flex", view === v ? "flex" : "hidden")
  const groupLabel = "px-2 pt-3 pb-1 text-xs font-medium text-muted-foreground"

  return (
    <OneScreen title="App control" wide>
      <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-2xl border bg-card px-3 py-2 shadow-xs">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Smartphone className="size-4" />
        </span>
        <p className="text-sm font-semibold">Patient app</p>
        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-800">Not connected to the app yet</span>
        {draft && problem && (
          <button type="button" onClick={() => (select(problem.section, problem.item), setView("edit"))} className="text-xs! text-destructive underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:basis-full">
            Go to the problem
          </button>
        )}
        <div className="ml-auto flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 text-right max-sm:basis-full">
          <SaveBar
            dirty={!!draft}
            problem={problem?.text}
            idle="All changes saved on this computer"
            onDiscard={discardDesign}
            onSave={() => (saveDesign() ? toast.success("App design saved", { description: "Kept on this computer until the app is connected." }) : toast.error("No room left to save", { description: "Remove some of the uploaded photos and try again." }))}
          />
        </div>
      </div>

      <div className="xl:hidden">
        <Segments<View> label="Part of the screen" className="w-full [&>button]:h-9 [&>button]:flex-1" options={[{ value: "sections", label: "Sections" }, { value: "edit", label: "Edit" }, { value: "phone", label: "Phone" }]} value={view} onChange={setView} />
      </div>

      <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[17rem_minmax(26rem,1fr)_23rem] 2xl:grid-cols-[19rem_minmax(26rem,1fr)_27rem]">
        <Pane
          icon={LayoutGrid}
          title="Sections"
          note="Drag to reorder"
          className={pane("sections")}
          bodyClassName="p-2"
          actions={
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="text-[13px]!">
                  <Plus /> Add
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                {EXTRAS.map((k) => {
                  const Icon = ICONS[k]
                  return (
                    <DropdownMenuItem key={k} onSelect={() => add(k)} className="items-start gap-2.5">
                      <Icon className="mt-0.5" />
                      <span>
                        <span className="block text-[13px] font-medium">{KINDS[k].label}</span>
                        <span className="block text-xs text-muted-foreground">{KINDS[k].hint}</span>
                      </span>
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          }
        >
          <button type="button" aria-pressed={selected === LOOK} onClick={() => (select(LOOK), setView("edit"))} className={cn("flex w-full items-center gap-2.5 rounded-xl py-1.5 pr-2.5 pl-6 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", selected === LOOK && "bg-primary/10 ring-1 ring-primary/40 ring-inset hover:bg-primary/10")}>
            <span className="grid size-8 place-items-center rounded-lg text-white" style={{ background: design.colour }}>
              <Palette className="size-4" />
            </span>
            <span>
              <span className="block text-[13px] leading-tight font-medium">Colour and style</span>
              <span className="block text-xs text-muted-foreground">{COLOURS.find((c) => c.main === design.colour)?.name}</span>
            </span>
          </button>
          <p className={groupLabel}>Always at the top</p>
          {row(at("top"))}
          {row(at("hero"))}
          <p className={groupLabel}>Home page</p>
          <ul>
            {body.map((s, i) => (
              <li key={s.id} data-row {...sort.row(i)} className={cn(sort.dragged === i && "opacity-40")}>
                {row(
                  s,
                  <span {...sort.grip(i, KINDS[s.kind].label)} className={GRIP}>
                    <GripVertical className="size-4" />
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className={groupLabel}>Always at the bottom</p>
          {row(at("tabs"))}
        </Pane>

        <Pane
          icon={Smartphone}
          tone="violet"
          title="Phone preview"
          note="Click a part of the app to edit it"
          className={cn(pane("phone"), "max-xl:order-last")}
          bodyClassName="grid grid-rows-[minmax(0,1fr)] place-items-center bg-muted/60 p-3 max-xl:h-[720px] max-xl:flex-none max-sm:px-1"
          actions={
            <Tip label="Go back to the app's original design">
              <Button variant="ghost" size="icon-sm" aria-label="Go back to the app's original design" onClick={() => editDesign(() => APP_DESIGN)}>
                <RotateCcw />
              </Button>
            </Tip>
          }
        >
          <AppPreview design={design} selected={selected} openItem={openItem} onSelect={(id) => select(id)} />
        </Pane>

        <Pane
          icon={current ? ICONS[current.kind] : Palette}
          tone="teal"
          title={current ? KINDS[current.kind].label : "Colour and style"}
          note={current ? KINDS[current.kind].hint : "For the whole app"}
          className={pane("edit")}
          actions={
            current &&
            KINDS[current.kind].extra &&
            !APP_DESIGN.sections.some((s) => s.id === current.id) && (
              <Button variant="ghost" size="icon-sm" aria-label="Delete this section" className="text-destructive hover:text-destructive" onClick={() => remove(current)}>
                <Trash2 />
              </Button>
            )
          }
        >
          {current ? <SectionEditor key={current.id} section={current} design={design} openItem={openItem} onOpen={setOpenItem} onChange={(change) => editSection(current.id, change)} /> : <LookEditor design={design} />}
        </Pane>
      </div>
    </OneScreen>
  )
}
