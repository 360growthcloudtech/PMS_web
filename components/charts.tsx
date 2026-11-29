"use client"

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatDateShort, formatINR, formatINRCompact } from "@/lib/format"

const PALETTE = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "oklch(0.7 0.08 140)", "oklch(0.65 0.05 250)"]

const revenueConfig = {
  upi: { label: "UPI", color: "var(--chart-1)" },
  card: { label: "Card", color: "var(--chart-2)" },
  cash: { label: "Cash", color: "var(--chart-3)" },
  pending: { label: "Pending", color: "var(--chart-4)" },
} satisfies ChartConfig

export function RevenueTrendChart({
  data,
  showPending = false,
  className = "h-72 w-full",
}: {
  data: { date: string; cash: number; card: number; upi: number; pending: number }[]
  showPending?: boolean
  className?: string
}) {
  const keys = showPending ? (["upi", "card", "cash", "pending"] as const) : (["upi", "card", "cash"] as const)
  return (
    <ChartContainer config={revenueConfig} className={`aspect-auto ${className}`}>
      <AreaChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <defs>
          {keys.map((k) => (
            <linearGradient key={k} id={`fill-${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={`var(--color-${k})`} stopOpacity={0.5} />
              <stop offset="95%" stopColor={`var(--color-${k})`} stopOpacity={0.05} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} tickFormatter={formatDateShort} />
        <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={(v) => formatINRCompact(v)} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator="dot"
              labelFormatter={(v) => formatDateShort(String(v))}
              formatter={(value, name) => (
                <div className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">{revenueConfig[name as keyof typeof revenueConfig]?.label}</span>
                  <span className="font-mono font-medium tabular-nums">{formatINR(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        {keys.map((k) => (
          <Area key={k} dataKey={k} type="monotone" stackId="a" stroke={`var(--color-${k})`} fill={`url(#fill-${k})`} strokeWidth={1.5} />
        ))}
        <ChartLegend content={<ChartLegendContent />} />
      </AreaChart>
    </ChartContainer>
  )
}

export function DonutChart({
  data,
  nameKey,
  valueKey,
  centerLabel,
  centerValue,
  className = "mx-auto h-64 w-full",
  valueFormatter = formatINR,
}: {
  data: Record<string, string | number>[]
  nameKey: string
  valueKey: string
  centerLabel: string
  centerValue: string
  className?: string
  valueFormatter?: (v: number) => string
}) {
  const config = Object.fromEntries(
    data.map((d, i) => [String(d[nameKey]), { label: String(d[nameKey]), color: PALETTE[i % PALETTE.length] }])
  ) satisfies ChartConfig
  return (
    <div className={`flex flex-col items-center gap-3 ${className}`}>
      <div className="relative min-h-48 w-full flex-1">
        <ChartContainer config={config} className="aspect-auto h-full w-full">
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  nameKey={nameKey}
                  formatter={(value, name) => (
                    <div className="flex w-full justify-between gap-4">
                      <span className="text-muted-foreground">{name}</span>
                      <span className="font-mono font-medium tabular-nums">{valueFormatter(Number(value))}</span>
                    </div>
                  )}
                />
              }
            />
            <Pie data={data} dataKey={valueKey} nameKey={nameKey} cx="50%" cy="50%" innerRadius="60%" outerRadius="88%" strokeWidth={2} paddingAngle={2}>
              {data.map((_, i) => (
                <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-semibold leading-tight tabular-nums text-foreground">{centerValue}</span>
          <span className="text-xs text-muted-foreground">{centerLabel}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs">
        {data.map((d, i) => (
          <div key={String(d[nameKey])} className="flex items-center gap-1.5">
            <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} />
            <span className="text-muted-foreground">{String(d[nameKey])}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function SimpleBarChart({
  data,
  xKey,
  bars,
  layout = "horizontal",
  className = "h-72 w-full",
  valueFormatter = formatINRCompact,
  stacked = false,
}: {
  data: Record<string, string | number>[]
  xKey: string
  bars: { key: string; label: string; color?: string }[]
  layout?: "horizontal" | "vertical"
  className?: string
  valueFormatter?: (v: number) => string
  stacked?: boolean
}) {
  const config = Object.fromEntries(
    bars.map((b, i) => [b.key, { label: b.label, color: b.color ?? PALETTE[i % PALETTE.length] }])
  ) satisfies ChartConfig
  const vertical = layout === "vertical"
  return (
    <ChartContainer config={config} className={`aspect-auto ${className}`}>
      <BarChart data={data} layout={layout} margin={{ left: vertical ? 8 : 0, right: 12, top: 8 }}>
        <CartesianGrid vertical={vertical} horizontal={!vertical} />
        {vertical ? (
          <>
            <YAxis dataKey={xKey} type="category" tickLine={false} axisLine={false} width={130} tick={{ fontSize: 11 }} />
            <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => valueFormatter(v)} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={(v) => valueFormatter(v)} />
          </>
        )}
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">{config[String(name)]?.label}</span>
                  <span className="font-mono font-medium tabular-nums">{valueFormatter(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        {bars.map((b) => (
          <Bar key={b.key} dataKey={b.key} fill={`var(--color-${b.key})`} radius={stacked ? 0 : 4} stackId={stacked ? "s" : undefined} maxBarSize={36} />
        ))}
        {bars.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
      </BarChart>
    </ChartContainer>
  )
}
