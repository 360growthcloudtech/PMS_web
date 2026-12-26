"use client"

import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { TextInput } from "@mantine/core"
import { ChartColumn, Eye, KeyRound, LifeBuoy, Lock, type LucideIcon, Megaphone, MessageCircle, MessageSquareText, Search, Smartphone, TriangleAlert, Zap } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { SimpleBarChart } from "@/components/charts"
import { DataGrid } from "@/components/data-grid"
import { PATIENT_ID_COLUMN, StatusCell } from "@/components/grid-cells"
import { EMPTY_QUERY, type QueryDraft, Support } from "@/components/modules/admin/whatsapp-support"
import { WhatsAppPreview } from "@/components/modules/admin/whatsapp-preview"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { switchWaTemplate, useClinicSettings } from "@/components/use-clinic-settings"
import { BigButton, OneScreen, Pane, Segments, StatStrip, SwitchRow, TONES, type Stat } from "@/components/workbench"
import { inBranch, messageLog } from "@/lib/data"
import { formatNumber, formatPercent } from "@/lib/format"
import type { MessageLog } from "@/lib/types"
import { CATEGORY_TEXT, CHANGE_TEMPLATE, TRIGGERS, withSample, type WaCategory, type WaTemplate } from "@/lib/whatsapp"
import { cn } from "@/lib/utils"

type View = "templates" | "support" | "log" | "failed" | "opened"

const LOOK: Record<WaCategory, { icon: LucideIcon; tone: keyof typeof TONES }> = {
  Utility: { icon: MessageSquareText, tone: "sky" },
  Marketing: { icon: Megaphone, tone: "amber" },
  Authentication: { icon: KeyRound, tone: "violet" },
}
const GRID: GridOptions<MessageLog> = { rowHeight: 48, headerHeight: 36, defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 110, cellStyle: { lineHeight: "46px" } } }

function toggle(t: WaTemplate, enabled: boolean) {
  switchWaTemplate(t.id, enabled)
  toast.success(`${t.name} is ${enabled ? "active" : "inactive"}`, { description: enabled ? TRIGGERS[t.trigger] : t.category === "Authentication" ? "Patients will not get login codes on WhatsApp." : "Patients will not get this message." })
}

/** Sent, delivered and opened, each as a share of what was sent. */
function Results({ template: { sent, delivered, read } }: { template: WaTemplate }) {
  if (!sent) return <p className="rounded-xl border border-dashed p-3 text-center text-[13px] text-muted-foreground">Not sent to anyone yet.</p>
  return (
    <dl className="grid grid-cols-3 gap-2">
      {[["Sent in 30 days", sent], ["Delivered", delivered], ["Opened", read]].map(([label, n]) => (
        <div key={label} className="rounded-xl border bg-muted/30 px-3 py-2">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="flex items-baseline justify-between text-lg font-semibold tabular-nums">
            {formatNumber(Number(n))} {n !== sent && <span className="text-xs font-medium text-muted-foreground">{formatPercent(Number(n) / sent)}</span>}
          </dd>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(Number(n) / sent) * 100}%` }} />
          </div>
        </div>
      ))}
    </dl>
  )
}

/** The wording, which only the software owner can change. */
function Details({ template: t }: { template: WaTemplate }) {
  const rows = [
    ["Goes out", TRIGGERS[t.trigger]],
    ["Type", CATEGORY_TEXT[t.category].label],
    ["Heading", t.header],
    ["Message", withSample(t.body)],
    ["Small text", t.footer],
    ["Button", t.button && [t.button.label, t.button.kind !== "reply" && t.button.value].filter(Boolean).join(" · ")],
  ].filter(([, value]) => value)
  return (
    <dl className="divide-y rounded-xl border text-[13px]">
      {rows.map(([label, value]) => (
        <div key={label} className="flex gap-3 px-3 py-2">
          <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
          <dd className="min-w-0 flex-1 break-words whitespace-pre-wrap">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function TemplateRow({ t, current, onOpen }: { t: WaTemplate; current: boolean; onOpen: () => void }) {
  const { icon: Icon, tone } = LOOK[t.category]
  return (
    <li className={cn("flex items-center gap-2 rounded-xl border border-transparent pr-2 hover:bg-muted", current && "border-primary/40 bg-primary/10 hover:bg-primary/10")}>
      <button type="button" aria-current={current || undefined} onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2 text-left text-[13px]! outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", TONES[tone])}>
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{t.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{TRIGGERS[t.trigger]}</span>
        </span>
      </button>
      <Switch size="sm" checked={t.enabled} aria-label={`Send ${t.name}`} title={t.enabled ? "Active. Click to stop sending it." : "Inactive. Click to start sending it."} onCheckedChange={(on) => toggle(t, on)} />
    </li>
  )
}

type Show = "all" | "on" | "off"
const isShown = (t: WaTemplate, show: Show) => show === "all" || t.enabled === (show === "on")

function Templates({ onAskChange }: { onAskChange: (t: WaTemplate) => void }) {
  const { waTemplates } = useClinicSettings()
  const [show, setShow] = useState<Show>("all")
  const [search, setSearch] = useState("")
  const [id, setId] = useState(waTemplates[0].id)

  const words = search.trim().toLowerCase()
  const shown = waTemplates.filter((t) => isShown(t, show) && (!words || `${t.name} ${t.body} ${TRIGGERS[t.trigger]}`.toLowerCase().includes(words)))
  const current = waTemplates.find((t) => t.id === id) ?? waTemplates[0]

  return (
    <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[18rem_1fr] xl:grid-cols-[19rem_1fr_19rem]">
      <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs max-md:max-h-96 md:max-xl:max-h-[36rem]">
        <div className="space-y-2 border-b p-2">
          <Segments
            label="Which templates"
            className="w-full [&>button]:flex-1"
            value={show}
            onChange={setShow}
            options={(["all", "on", "off"] as const).map((value) => ({
              value,
              label: (
                <>
                  {{ all: "All", on: "Active", off: "Inactive" }[value]} <span className="text-xs tabular-nums opacity-75">{waTemplates.filter((t) => isShown(t, value)).length}</span>
                </>
              ),
            }))}
          />
          <TextInput size="sm" aria-label="Search templates" placeholder="Search templates…" leftSection={<Search className="size-4" />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
        </div>
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
          {shown.map((t) => (
            <TemplateRow key={t.id} t={t} current={t.id === id} onOpen={() => setId(t.id)} />
          ))}
          {!shown.length && <li className="p-6 text-center text-[13px] text-muted-foreground">No templates here.</li>}
        </ul>
      </section>

      <Pane
        icon={LOOK[current.category].icon}
        tone={LOOK[current.category].tone}
        title={current.name}
        note={`${CATEGORY_TEXT[current.category].label} · ${current.language}`}
        bodyClassName="space-y-3"
        footer={
          <>
            <p className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5 shrink-0" /> The wording is fixed. You can switch it on or off.
            </p>
            <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => onAskChange(current)}>
              <LifeBuoy /> Ask for a change
            </Button>
          </>
        }
      >
        <div className={cn("rounded-xl border px-3 py-2.5", current.enabled && "border-emerald-600/30 bg-emerald-500/10")}>
          <SwitchRow
            label={current.enabled ? "Active: patients get this message" : "Inactive: nobody gets this message"}
            hint={`${TRIGGERS[current.trigger]}${current.category === "Authentication" ? ". Patients need it to sign in." : current.category === "Marketing" ? `. ${CATEGORY_TEXT.Marketing.hint}.` : ""}`}
            checked={current.enabled}
            onChange={(on) => toggle(current, on)}
          />
        </div>
        <Results template={current} />
        <Details template={current} />
      </Pane>

      <Pane icon={Smartphone} tone="emerald" title="On the patient's phone" note="With a sample patient" className="max-xl:md:col-span-2" bodyClassName="flex flex-col p-0">
        <WhatsAppPreview template={current} />
      </Pane>
    </div>
  )
}

function Opened({ templates }: { templates: WaTemplate[] }) {
  const used = templates.filter((t) => t.sent > 0)
  const byRate = [...used].sort((a, b) => b.read / b.sent - a.read / a.sent)
  return (
    <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[1fr_22rem]">
      <Pane icon={ChartColumn} title="Delivered and opened" note="By template, last 30 days" bodyClassName="flex">
        <SimpleBarChart
          data={used.map((t) => ({ name: t.name, delivered: t.delivered, read: t.read }))}
          xKey="name"
          layout="vertical"
          className="h-full min-h-96 w-full"
          valueFormatter={(v) => formatNumber(v)}
          bars={[
            { key: "delivered", label: "Delivered" },
            { key: "read", label: "Opened" },
          ]}
        />
      </Pane>
      <Pane icon={Eye} tone="emerald" title="Opened most" note="Share of sent messages that were opened" bodyClassName="p-0">
        <ol className="divide-y">
          {byRate.map((t) => (
            <li key={t.id} className="px-3 py-2 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="truncate font-medium">{t.name}</span>
                <span className="font-semibold tabular-nums">{formatPercent(t.read / t.sent)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary" style={{ width: `${(t.read / t.sent) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      </Pane>
    </div>
  )
}

export function WhatsAppModule() {
  const { branch } = useBranch()
  const { waTemplates, supportQueries } = useClinicSettings()
  const [view, setView] = useState<View>("templates")
  // Kept here so that a half-written query survives a look at another tab.
  const [query, setQuery] = useState<QueryDraft>(EMPTY_QUERY)
  const askChange = (t: WaTemplate) => {
    setQuery({ topic: CHANGE_TEMPLATE, message: `About “${t.name}”: ` })
    setView("support")
  }

  const log = useMemo(() => inBranch(messageLog, branch), [branch])
  const failed = useMemo(() => log.filter((m) => m.status === "Failed"), [log])
  const sum = (key: "sent" | "delivered" | "read") => waTemplates.reduce((n, t) => n + t[key], 0)

  const cols = useMemo<ColDef<MessageLog>[]>(
    () => [
      { ...PATIENT_ID_COLUMN, minWidth: 220, flex: 1.4 } as ColDef<MessageLog>,
      {
        field: "templateId",
        headerName: "Template",
        minWidth: 200,
        flex: 1.4,
        valueGetter: (p) => waTemplates.find((t) => t.id === p.data?.templateId)?.name ?? "Old template",
        cellRenderer: ({ value }: ICellRendererParams<MessageLog>) => (
          <span className="flex items-center gap-1.5">
            <Zap className="size-3.5 text-muted-foreground" /> {value}
          </span>
        ),
      },
      { field: "sentAt", headerName: "Sent at", minWidth: 150, sort: "desc" },
      { field: "channel", headerName: "Sent by" },
      { field: "status", cellRenderer: StatusCell },
    ],
    [waTemplates]
  )

  const stats: Stat<View>[] = [
    { id: "templates", label: "Active", hint: "Active templates. Switch them on or off here.", icon: MessageSquareText, tone: "blue", value: `${waTemplates.filter((t) => t.enabled).length} of ${waTemplates.length}` },
    { id: "log", label: "Sent, 7 days", hint: "Every message of the last 7 days", icon: MessageCircle, tone: "emerald", value: formatNumber(log.length) },
    { id: "failed", label: "Failed, 7 days", hint: "Messages that did not reach the patient. They are sent again by SMS.", icon: TriangleAlert, tone: "rose", value: failed.length },
    { id: "opened", label: "Opened", hint: `In the last 30 days. ${formatPercent(sum("delivered") / sum("sent"), 1)} were delivered. See it by template.`, icon: Eye, tone: "sky", value: formatPercent(sum("read") / sum("sent"), 1) },
    { id: "support", label: "Open queries", hint: "Queries to support that are waiting for a reply", icon: LifeBuoy, tone: "violet", value: supportQueries.filter((q) => !q.reply).length },
  ]

  return (
    <OneScreen wide title="WhatsApp templates">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Show" stats={stats} value={view} onChange={setView} />
        <BigButton main icon={LifeBuoy} onClick={() => setView("support")}>
          Support
        </BigButton>
        <BigButton icon={Megaphone} onClick={() => toast.info("Campaign builder would open here")}>
          New campaign
        </BigButton>
      </div>
      {view === "templates" && <Templates onAskChange={askChange} />}
      {view === "support" && <Support draft={query} onChange={setQuery} />}
      {(view === "log" || view === "failed") && <DataGrid key={view} fill gridOptions={GRID} rowData={view === "failed" ? failed : log} columnDefs={cols} exportName={view === "failed" ? "whatsapp-failed" : "whatsapp-log"} searchPlaceholder="Search patient or template…" />}
      {view === "opened" && <Opened templates={waTemplates} />}
    </OneScreen>
  )
}
