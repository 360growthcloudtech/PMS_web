"use client"

// The main numbers at the top of the dashboard, and the chart of the chosen one.
import { useId } from "react"
import { Area, Bar, CartesianGrid, ComposedChart, Line, Rectangle, ReferenceDot, ReferenceLine, XAxis, YAxis } from "recharts"
import { ArrowDownRight, ArrowUpRight, Banknote, CalendarCheck, CalendarX2, CreditCard, Hourglass, Pill, Receipt, Smartphone, Star, UserPlus, UserRound, Wallet, type LucideIcon } from "lucide-react"
import { SLOTS } from "@/components/modules/admin/dashboard-tiles"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { TODAY } from "@/lib/data"
import { ADDS_UP, type Dashboard, METRIC_IDS, METRICS, type MetricId } from "@/lib/dashboard"
import { formatDate, formatDateShort, formatINR, formatINRCompact, formatNumber, formatPercent, weekday } from "@/lib/format"
import { round1 } from "@/lib/storage"
import { cn } from "@/lib/utils"

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
/** More days than this are too thin as bars. */
const MOST_BARS = 45

/** Each number keeps its colour, on its card and in the big chart. */
const LOOKS: Record<MetricId, { icon: LucideIcon; light: string; dark: string }> = {
  collected: { icon: Wallet, light: "#257de0", dark: "#338ced" },
  unpaid: { icon: Hourglass, light: "#f47230", dark: "#e76624" },
  visits: { icon: CalendarCheck, light: "#6a4ce2", dark: "#9887ef" },
  newPatients: { icon: UserPlus, light: "#00b894", dark: "#00a888" },
  averageBill: { icon: Receipt, light: "#008a17", dark: "#0aac23" },
  products: { icon: Pill, light: "#ee7fac", dark: "#e24d8b" },
  noShow: { icon: CalendarX2, light: "#ec4647", dark: "#eb6263" },
  rating: { icon: Star, light: "#f2a600", dark: "#d28e05" },
}

export const showMetric = (id: MetricId, value: number | null, short = true) => {
  if (value === null) return "—"
  const { unit } = METRICS[id]
  if (unit === "money") return short ? formatINRCompact(Math.round(value)) : formatINR(Math.round(value))
  if (unit === "percent") return formatPercent(value, 1)
  return unit === "rating" ? value.toFixed(1) : formatNumber(Math.round(value))
}

export const perDay = (n: number) => (n < 10 ? String(round1(n)) : formatNumber(Math.round(n)))

/** The highest and lowest day drawn. Today is not over, so it is never the lowest. */
function extremes(board: Dashboard, id: MetricId) {
  const days = board.trend.flatMap((d) => (d[id] === null ? [] : [{ date: d.date, value: d[id] }]))
  if (days.length < 2) return null
  const over = days.filter((d) => d.date !== TODAY)
  return { high: days.reduce((a, b) => (b.value > a.value ? b : a)), low: over.reduce((a, b) => (b.value < a.value ? b : a)) }
}

/** Long periods are squeezed into a few groups of days, so the shape stays readable. */
function squeeze(values: number[], most = 14) {
  const size = Math.ceil(values.length / most)
  return Array.from({ length: Math.ceil(values.length / size) }, (_, i) => {
    const part = values.slice(i * size, (i + 1) * size)
    return part.reduce((a, b) => a + b, 0) / part.length
  })
}

export function Ring({ share }: { share: number }) {
  const pct = Math.min(100, Math.max(0, share * 100))
  return (
    <span className="relative grid size-14 place-items-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
        <circle cx="20" cy="20" r="16.5" fill="none" stroke="var(--tone)" strokeOpacity="0.18" strokeWidth="5" />
        {pct > 0 && <circle cx="20" cy="20" r="16.5" fill="none" stroke="var(--tone)" strokeWidth="5" strokeLinecap="round" pathLength="100" strokeDasharray={`${pct} 100`} className="transition-[stroke-dasharray] duration-500" />}
      </svg>
      <span className="text-xs font-semibold tabular-nums">{formatPercent(share)}</span>
    </span>
  )
}

/** Two parts of one amount: the lit part is what this number is about. */
export function PartBar({ share }: { share: number }) {
  return (
    <span className="flex h-3 w-full gap-0.5">
      <span className="h-full rounded-[3px] bg-(--tone)/20" style={{ flexGrow: 1 - share, flexBasis: 0 }} />
      {share > 0 && <span className="h-full min-w-1 rounded-[3px] bg-(--tone)" style={{ flexGrow: share, flexBasis: 0 }} />}
    </span>
  )
}

export function Columns({ values }: { values: number[] }) {
  const bars = squeeze(values)
  const most = Math.max(...bars) || 1
  return (
    <span className="flex h-12 w-full items-end gap-0.5">
      {bars.map((v, i) => (
        <span key={i} className={cn("min-h-0.5 flex-1 rounded-t-[3px] bg-(--tone)", v < most && "opacity-45")} style={{ height: `${(v / most) * 100}%` }} />
      ))}
    </span>
  )
}

export function Wave({ values }: { values: number[] }) {
  const fill = useId()
  const line = squeeze(values)
  if (line.length < 2) return null
  const most = Math.max(...line) || 1
  const points = line.map((v, i) => `${((i / (line.length - 1)) * 100).toFixed(1)},${(38 - (v / most) * 34).toFixed(1)}`)
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-12 w-full">
      <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--tone)" stopOpacity="0.45" />
        <stop offset="1" stopColor="var(--tone)" stopOpacity="0" />
      </linearGradient>
      <polygon points={`0,40 ${points.join(" ")} 100,40`} fill={`url(#${fill})`} />
      <polyline points={points.join(" ")} fill="none" stroke="var(--tone)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Where the number sits between the lowest and the highest day. */
function Between({ value, low, high }: { value: number; low: number; high: number }) {
  const at = high > low ? Math.min(100, Math.max(0, ((value - low) / (high - low)) * 100)) : 50
  return (
    <span className="block w-full text-[11px] text-muted-foreground tabular-nums">
      <span className="relative mx-2 my-1.5 block h-2 rounded-full bg-linear-to-r from-(--tone)/15 to-(--tone)/60">
        <span className="absolute top-1/2 size-4 -translate-1/2 rounded-full border-[3px] border-card bg-(--tone) shadow" style={{ left: `${at}%` }} />
      </span>
      <span className="flex justify-between gap-2">
        <span>{formatINRCompact(Math.round(low))}</span>
        <span>{formatINRCompact(Math.round(high))}</span>
      </span>
    </span>
  )
}

/** A row of the same picture, coloured in as far as the number goes. */
export function Filled({ icon: Icon, count, lit, className }: { icon: LucideIcon; count: number; lit: number; className: string }) {
  const row = (tone: string) => Array.from({ length: count }, (_, i) => <Icon key={i} className={cn("shrink-0 fill-current", className, tone)} />)
  return (
    <span className="relative inline-flex">
      <span className="flex">{row("text-(--tone)/20")}</span>
      <span className="absolute inset-y-0 left-0 flex overflow-hidden" style={{ width: `${Math.min(1, lit / count) * 100}%` }}>
        {row("text-(--tone)")}
      </span>
    </span>
  )
}

/** Each number gets the picture that explains it, and the same thing in words. */
function explain(board: Dashboard, id: MetricId): { picture?: React.ReactNode; words: string } {
  const { value } = board.metrics[id]
  const daily = board.trend.map((d) => d[id] ?? 0)
  const billed = (board.metrics.collected.value ?? 0) + (board.metrics.unpaid.value ?? 0)
  const average = board.days === 1 ? `Next to the ${board.chartDays - 1} days before` : `${perDay((value ?? 0) / board.days)} a day on average`
  switch (id) {
    case "collected":
      return billed ? { picture: <Ring share={(value ?? 0) / billed} />, words: `${formatPercent((value ?? 0) / billed)} of the billed amount is received` } : { words: "No bills in these days" }
    case "unpaid":
      return billed ? { picture: <PartBar share={(value ?? 0) / billed} />, words: `${formatPercent((value ?? 0) / billed, 1)} of the billed amount is still due` } : { words: "No bills in these days" }
    case "visits":
      return { picture: <Columns values={daily} />, words: average }
    case "newPatients":
      return { picture: <Wave values={daily} />, words: average }
    case "averageBill": {
      const ends = extremes(board, id)
      if (value === null) return { words: "No bills in these days" }
      return { picture: ends && <Between value={value} low={Math.min(ends.low.value, value)} high={ends.high.value} />, words: ends ? "Dot: average. Ends: lowest and highest day" : "Billed amount per bill" }
    }
    case "products":
      return board.productShare === null ? { words: "No bills in these days" } : { picture: <Ring share={board.productShare} />, words: `${formatPercent(board.productShare)} of sales are products` }
    case "noShow":
      if (value === null) return { words: "No visits were due yet" }
      return { picture: <Filled icon={UserRound} count={10} lit={value * 10} className="size-3 sm:size-[18px]" />, words: value ? `About 1 in ${Math.max(1, Math.round(1 / value))} patients did not come` : "Everyone came" }
    case "rating":
      return { picture: <Filled icon={Star} count={5} lit={value ?? 0} className="size-5 sm:size-6" />, words: value === null ? "No reviews in these days" : `From ${formatNumber(board.feedback.count)} ${board.feedback.count === 1 ? "review" : "reviews"}` }
  }
}

interface NumberCardProps {
  icon: LucideIcon
  /** The card's colour in light and dark mode. */
  light: string
  dark: string
  label: string
  value: React.ReactNode
  picture?: React.ReactNode
  /** What the picture shows, in words. */
  words: string
  title?: string
  /** Set at the right of the name. */
  badge?: React.ReactNode
  on?: boolean
  onClick: () => void
}

/** One main number, with the picture that explains it. */
export function NumberCard({ icon: Icon, light, dark, label, value, picture, words, title, badge, on, onClick }: NumberCardProps) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={on}
      onClick={onClick}
      style={{ "--light": light, "--dark": dark } as React.CSSProperties}
      className={cn("relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-2xl border bg-card bg-linear-to-br from-(--tone)/10 to-transparent to-60% p-3 text-left shadow-xs transition-all [--tone:var(--light)] hover:-translate-y-0.5 hover:border-(--tone)/50 hover:shadow-md sm:p-4 dark:[--tone:var(--dark)]", FOCUS, on && "border-(--tone) from-(--tone)/20 ring-1 ring-(--tone) ring-inset")}
    >
      <span className="flex w-full items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-(--tone)/15 text-(--tone) max-sm:hidden">
          <Icon className="size-[18px]" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
        {badge}
      </span>
      <span className="flex w-full flex-1 items-center justify-between gap-4 max-sm:flex-col max-sm:items-start max-sm:gap-1">
        <span className="shrink-0 text-2xl leading-9 font-semibold tabular-nums sm:text-3xl">{value}</span>
        <span className="flex h-14 min-w-0 flex-1 items-center justify-end max-sm:w-full max-sm:flex-none max-sm:justify-start sm:max-w-44" aria-hidden>
          {picture}
        </span>
      </span>
      <span className="block text-xs text-muted-foreground">{words}</span>
    </button>
  )
}

/** How much a number moved; green when that is good. */
export function ChangeBadge({ change, good }: { change: number | null; good: number }) {
  if (change === null) return null
  const steady = Math.abs(change) < 0.005
  const Arrow = change > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn("flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums", steady ? "bg-muted text-muted-foreground" : change * good > 0 ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" : "bg-rose-500/12 text-rose-700 dark:text-rose-400")}>
      {!steady && <Arrow className="size-3.5" aria-hidden />}
      {steady ? "Same" : change >= 2 ? `${round1(change + 1)}×` : formatPercent(Math.abs(change))}
      <span className="sr-only">{steady ? "" : change > 0 ? " up" : " down"}</span>
    </span>
  )
}

/** Every number is a button: it decides what the big chart draws. */
export function MetricStrip({ board, value, onChange }: { board: Dashboard; value: MetricId; onChange: (id: MetricId) => void }) {
  return (
    <div role="group" aria-label="Main numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {METRIC_IDS.map((id) => {
        const { label, good, hint } = METRICS[id]
        const { value: total, change } = board.metrics[id]
        return <NumberCard key={id} {...LOOKS[id]} {...explain(board, id)} label={label} value={showMetric(id, total)} title={`${hint}. Click to see it day by day.`} badge={<ChangeBadge change={change} good={good} />} on={value === id} onClick={() => onChange(id)} />
      })}
    </div>
  )
}

function Fact({ label, value, date, onDay }: { label: string; value: string; date?: string; onDay?: (date: string) => void }) {
  const inside = (
    <>
      <span className="block truncate text-xs text-muted-foreground">{label}</span>
      <span className="block text-lg leading-snug font-semibold tabular-nums">{value}</span>
      {date && (
        <span className="block truncate text-xs text-muted-foreground">
          {weekday(date)}, {formatDateShort(date)}
        </span>
      )}
    </>
  )
  const look = "min-w-0 rounded-xl bg-muted/50 px-3 py-2 text-left"
  return date && onDay ? (
    <button type="button" title="Open this day" onClick={() => onDay(date)} className={cn(look, "transition-colors hover:bg-muted", FOCUS)}>
      {inside}
    </button>
  ) : (
    <p className={look}>{inside}</p>
  )
}

export function MetricChart({ board, metric, from, onDay }: { board: Dashboard; metric: MetricId; /** First chosen day; the ones before it are only drawn for context. */ from: string; onDay: (date: string) => void }) {
  const fill = useId()
  const { label } = METRICS[metric]
  const { light, dark } = LOOKS[metric]
  const data = board.trend.map((d) => ({ date: d.date, now: d[metric], before: d.before?.[metric] ?? null, beforeDate: d.before?.date }))
  const adds = ADDS_UP.includes(metric)
  const bars = adds && data.length <= MOST_BARS
  const total = board.metrics[metric].value
  const ends = extremes(board, metric)
  // An average of averages would not match the card, so those use the number itself.
  const whole = board.chartDays === board.days
  const average = adds ? data.reduce((n, d) => n + (d.now ?? 0), 0) / data.length : whole ? total : null
  const showAverage = (v: number) => (METRICS[metric].unit === "count" ? perDay(v) : showMetric(metric, v))
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
        <Fact label={adds ? "Total" : "Overall"} value={showMetric(metric, total)} />
        {adds && average !== null && <Fact label={whole ? "Average a day" : `Average of ${board.chartDays} days`} value={showAverage(average)} />}
        {ends && <Fact label="Highest day" value={showMetric(metric, ends.high.value)} date={ends.high.date} onDay={onDay} />}
        {ends && <Fact label="Lowest day" value={showMetric(metric, ends.low.value)} date={ends.low.date} onDay={onDay} />}
      </div>
      <ChartContainer config={{ now: { label, theme: { light, dark } } }} className="aspect-auto h-64 w-full cursor-pointer sm:h-72">
        <ComposedChart
          data={data}
          margin={{ left: 0, right: 20, top: 22, bottom: 0 }}
          onClick={(e) => {
            if (typeof e?.activeLabel === "string") onDay(e.activeLabel)
          }}
        >
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--color-now)" stopOpacity={bars ? 1 : 0.4} />
              <stop offset="1" stopColor="var(--color-now)" stopOpacity={bars ? 0.45 : 0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 5" />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} height={28} minTickGap={36} tick={{ fontSize: 12 }} tickFormatter={formatDateShort} />
          <YAxis tickLine={false} axisLine={false} width={54} tickCount={5} tick={{ fontSize: 12 }} domain={metric === "rating" ? [0, 5] : [0, "auto"]} allowDecimals={metric === "noShow" || metric === "rating"} tickFormatter={(v) => (metric === "noShow" ? formatPercent(v) : showMetric(metric, v))} />
          <ChartTooltip
            cursor={bars ? { fill: "var(--muted)", opacity: 0.7 } : undefined}
            content={({ active, payload }) => {
              const row = active && (payload?.[0]?.payload as (typeof data)[number] | undefined)
              if (!row) return null
              return (
                <div className="rounded-lg border bg-popover px-3 py-2 text-[13px] shadow-lg">
                  <p className="font-medium">
                    {weekday(row.date)}, {formatDate(row.date)}
                    {row.date === TODAY && <span className="font-normal text-muted-foreground"> · so far</span>}
                  </p>
                  <p className="flex justify-between gap-4">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-semibold tabular-nums">{showMetric(metric, row.now, false)}</span>
                  </p>
                  {row.beforeDate && (
                    <p className="flex justify-between gap-4 text-muted-foreground">
                      <span>{formatDateShort(row.beforeDate)}</span>
                      <span className="tabular-nums">{showMetric(metric, row.before, false)}</span>
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">Click to open this day</p>
                </div>
              )
            }}
          />
          {bars ? (
            <Bar
              dataKey="now"
              maxBarSize={44}
              animationDuration={500}
              shape={({ x, y, width, height, payload }) => <Rectangle x={x} y={y} width={width} height={height} radius={[Math.min(6, width / 3), Math.min(6, width / 3), 0, 0]} fill={payload.date === ends?.high.date ? "var(--color-now)" : `url(#${fill})`} opacity={payload.date < from ? 0.4 : 1} />}
            />
          ) : (
            <Area dataKey="now" type="monotone" stroke="var(--color-now)" fill={`url(#${fill})`} fillOpacity={1} strokeWidth={2.5} connectNulls activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }} animationDuration={500} />
          )}
          {average !== null && <ReferenceLine y={average} stroke="var(--foreground)" strokeOpacity={0.55} strokeWidth={1.5} />}
          {board.hasBefore && <Line dataKey="before" type="monotone" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={false} connectNulls isAnimationActive={false} />}
          {ends && <ReferenceDot x={ends.high.date} y={ends.high.value} r={bars ? 0 : 4} fill="var(--color-now)" stroke="var(--card)" strokeWidth={bars ? 0 : 2} label={{ value: showMetric(metric, ends.high.value), position: "top", fontSize: 12, fontWeight: 600, fill: "var(--foreground)" }} />}
        </ComposedChart>
      </ChartContainer>
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-muted-foreground" style={{ "--light": light, "--dark": dark } as React.CSSProperties}>
        <li className="flex items-center gap-1.5">
          <span className={cn("bg-(--light) dark:bg-(--dark)", bars ? "size-2.5 rounded-[3px]" : "h-0.5 w-4")} aria-hidden /> {label} each day
        </li>
        {average !== null && (
          <li className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-foreground/55" aria-hidden /> {adds ? "Average a day" : "Overall"}
          </li>
        )}
        {board.hasBefore && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-muted-foreground" aria-hidden /> The {board.beforeDays} days before
          </li>
        )}
      </ul>
    </>
  )
}

const MODE_ICONS = { UPI: Smartphone, Card: CreditCard, Cash: Banknote }

export function PaidBy({ modes }: { modes: Dashboard["modes"] }) {
  const total = modes.reduce((n, m) => n + m.value, 0)
  return (
    <section aria-label="How patients paid" className="mt-auto space-y-3 border-t pt-4">
      <h4 className="text-[13px] font-medium">How patients paid</h4>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {total ? modes.map((m, n) => m.value > 0 && <span key={m.label} className={cn("h-full transition-[flex-grow] duration-500", SLOTS[n])} style={{ flexGrow: m.value, flexBasis: 0 }} />) : <span className="flex-1 bg-muted" />}
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {modes.map((m, n) => {
          const Icon = MODE_ICONS[m.label]
          return (
            <li key={m.label} className="flex min-w-0 items-center gap-3 rounded-xl bg-muted/50 p-2.5">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg text-white max-sm:hidden", SLOTS[n])}>
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className={cn("size-2 shrink-0 rounded-[2px] sm:hidden", SLOTS[n])} aria-hidden />
                  {m.label} · {formatPercent(total ? m.value / total : 0)}
                </span>
                <span className="block font-semibold tabular-nums">{formatINRCompact(m.value)}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
