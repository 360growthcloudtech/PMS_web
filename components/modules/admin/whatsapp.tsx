"use client"

import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { CheckCheck, MessageCircle, Send, TriangleAlert, Zap } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { SimpleBarChart } from "@/components/charts"
import { DataGrid } from "@/components/data-grid"
import { PatientIdCell, StatusCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { inBranch, messageLog, templates } from "@/lib/data"
import { formatNumber, formatPercent } from "@/lib/format"
import type { MessageLog, MessageTemplate } from "@/lib/types"

const PREVIEW_VALUES = ["Ananya", "Laser Hair Reduction", "Dr. Sana Qureshi", "14 Oct", "4:15 PM", "Bandra West"]

/** Fill template placeholders ({{1}}, {{2}}…) with sample values for preview. */
function fillPreview(body: string) {
  return body.replace(/\{\{(\d)\}\}/g, (_, n) => PREVIEW_VALUES[Number(n) - 1] ?? "…")
}

function TemplateCard({ t }: { t: MessageTemplate }) {
  const [enabled, setEnabled] = useState(t.enabled)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-mono text-sm">{t.name}</CardTitle>
        <CardDescription>
          <Zap className="mr-1 inline size-3" />
          {t.trigger}
        </CardDescription>
        <CardAction>
          <Switch
            checked={enabled}
            disabled={t.status !== "Approved"}
            onCheckedChange={(v) => {
              setEnabled(v)
              toast.success(`${t.name} ${v ? "enabled" : "paused"}`)
            }}
          />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-lg rounded-tl-none bg-emerald-500/10 p-3 text-sm dark:bg-emerald-500/15">{fillPreview(t.body)}</div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <StatusBadge status={t.status} />
          <Badge variant="outline">{t.category}</Badge>
          <Badge variant="outline">{t.language}</Badge>
          {t.sent > 0 && (
            <span className="ml-auto text-muted-foreground">
              {formatNumber(t.sent)} sent · {formatPercent(t.read / t.sent)} read
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export function WhatsAppModule() {
  const { branch } = useBranch()
  const log = useMemo(() => inBranch(messageLog, branch), [branch])
  const sent = templates.reduce((s, t) => s + t.sent, 0)
  const delivered = templates.reduce((s, t) => s + t.delivered, 0)
  const read = templates.reduce((s, t) => s + t.read, 0)
  const failed = log.filter((m) => m.status === "Failed").length

  const chart = templates
    .filter((t) => t.sent > 0)
    .map((t) => ({ name: t.name.replace(/_/g, " "), delivered: t.delivered, read: t.read }))

  const cols = useMemo<ColDef<MessageLog>[]>(
    () => [
      { field: "sentAt", headerName: "Sent at", minWidth: 160, sort: "desc" },
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 200 },
      { field: "templateId", headerName: "Template", valueFormatter: (p) => templates.find((t) => t.id === p.value)?.name ?? "", minWidth: 220, cellClass: "font-mono text-xs" },
      { field: "channel", maxWidth: 120 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 120 },
    ],
    []
  )

  return (
    <>
      <PageHeader
        title="WhatsApp automation"
        description="Official WhatsApp Business API with approved templates. SMS and email are used as fallback."
        actions={
          <Button onClick={() => toast.info("Campaign builder would open here")}>
            <Send /> New campaign
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Messages sent (30 days)" value={formatNumber(sent)} icon={MessageCircle} />
        <StatCard label="Delivery rate" value={formatPercent(delivered / sent, 1)} icon={CheckCheck} tone="success" />
        <StatCard label="Read rate" value={formatPercent(read / sent, 1)} icon={CheckCheck} tone="info" />
        <StatCard label="Failed (7 days)" value={failed} icon={TriangleAlert} tone="danger" hint="Retried via SMS" />
      </div>
      <Tabs defaultValue="templates">
        <TabsList>
          <TabsTrigger value="templates">Templates & triggers</TabsTrigger>
          <TabsTrigger value="log">Message log</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
        </TabsList>
        <TabsContent value="templates" className="mt-2 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => (
            <TemplateCard key={t.id} t={t} />
          ))}
        </TabsContent>
        <TabsContent value="log" className="mt-2">
          <DataGrid rowData={log} columnDefs={cols} height={560} exportName="whatsapp-log" searchPlaceholder="Search messages…" />
        </TabsContent>
        <TabsContent value="performance" className="mt-2">
          <Card>
            <CardHeader>
              <CardTitle>Delivered vs read by template</CardTitle>
            </CardHeader>
            <CardContent>
              <SimpleBarChart
                data={chart}
                xKey="name"
                layout="vertical"
                className="h-96 w-full"
                valueFormatter={(v) => formatNumber(v)}
                bars={[
                  { key: "delivered", label: "Delivered" },
                  { key: "read", label: "Read" },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}
