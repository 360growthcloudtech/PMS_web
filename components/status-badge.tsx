import { cn } from "@/lib/utils"

const TONES: Record<string, string> = {
  // appointments
  Booked: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
  Confirmed: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  Arrived: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  Waiting: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "In Session": "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  Completed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Cancelled: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  "No Show": "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300",
  // billing
  Paid: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Partial: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  Pending: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  // loyalty points
  Earned: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Redeemed: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  Bonus: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  Adjusted: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  // generic
  Active: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Inactive: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300",
  "On Leave": "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "Being set up": "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  Available: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Occupied: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  Cleaning: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  Maintenance: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  Present: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Absent: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  Leave: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "Half Day": "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  Signed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Approved: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Rejected: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  Read: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Delivered: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  Sent: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
  Failed: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  New: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  "Low stock": "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "Out of stock": "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  "In stock": "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
}

const DOTS: Record<string, string> = {
  Waiting: "bg-amber-500",
  "In Session": "bg-violet-500",
  Arrived: "bg-indigo-500",
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-xs font-medium whitespace-nowrap",
        TONES[status] ?? "bg-muted text-muted-foreground",
        className
      )}
    >
      {DOTS[status] && <span className={cn("size-1.5 rounded-full", DOTS[status])} />}
      {status}
    </span>
  )
}
