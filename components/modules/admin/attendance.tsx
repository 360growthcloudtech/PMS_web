"use client"

import { useMemo, useState } from "react"
import { CalendarCheck, CalendarX, UserCheck, Users } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { addDays, attendance, getStaff, inBranch, TODAY } from "@/lib/data"
import { formatDate, formatTime, initials, ROLE_LABELS, weekday } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Attendance } from "@/lib/types"

const CELL: Record<Attendance["status"], string> = {
  Present: "bg-emerald-500",
  "Half Day": "bg-sky-500",
  Leave: "bg-amber-400",
  Absent: "bg-rose-500",
}

export function AttendanceModule() {
  const { branch } = useBranch()
  const [overrides, setOverrides] = useState<Record<string, Partial<Attendance>>>({})
  const rows = useMemo(() => inBranch(attendance, branch), [branch])
  const today = rows.filter((a) => a.date === TODAY).map((a) => ({ ...a, ...overrides[a.id] }))
  const days = Array.from({ length: 14 }, (_, i) => addDays(TODAY, -13 + i))
  const staffIds = [...new Set(rows.map((r) => r.staffId))]

  const update = (id: string, patch: Partial<Attendance>, msg: string) => {
    setOverrides((o) => ({ ...o, [id]: { ...o[id], ...patch } }))
    toast.success(msg)
  }

  return (
    <>
      <PageHeader title="Attendance & availability" description="Daily attendance and availability marking for therapists, doctors and staff." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Staff on roster" value={today.length} icon={Users} />
        <StatCard label="Present today" value={today.filter((a) => a.status === "Present" || a.status === "Half Day").length} icon={UserCheck} tone="success" />
        <StatCard label="Available now" value={today.filter((a) => a.available).length} icon={CalendarCheck} tone="info" hint="Can take walk-ins" />
        <StatCard label="On leave / absent" value={today.filter((a) => a.status === "Leave" || a.status === "Absent").length} icon={CalendarX} tone="warning" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Today · {formatDate(TODAY)}</CardTitle>
          <CardDescription>Mark attendance and toggle availability. Unavailable therapists are hidden from booking.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Staff</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Check in</TableHead>
                <TableHead>Check out</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Available</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {today.map((a) => {
                const s = getStaff(a.staffId)!
                return (
                  <TableRow key={a.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar size="sm">
                          <AvatarFallback className="bg-primary/10 text-[10px] text-primary">{initials(s.name)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{s.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{ROLE_LABELS[s.role]}</TableCell>
                    <TableCell className="font-mono text-xs">{formatTime(a.checkIn)}</TableCell>
                    <TableCell className="font-mono text-xs">{formatTime(a.checkOut)}</TableCell>
                    <TableCell>
                      <Select value={a.status} onValueChange={(v) => update(a.id, { status: v as Attendance["status"], available: v === "Present" }, `${s.name} marked ${v}`)}>
                        <SelectTrigger size="sm" className="w-32">
                          <SelectValue>
                            <StatusBadge status={a.status} />
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {(["Present", "Half Day", "Leave", "Absent"] as const).map((st) => (
                            <SelectItem key={st} value={st}>
                              {st}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right">
                      <Switch
                        checked={a.available}
                        disabled={a.status !== "Present" && a.status !== "Half Day"}
                        onCheckedChange={(v) => update(a.id, { available: v }, `${s.name} is now ${v ? "available" : "unavailable"}`)}
                      />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Last 14 days</CardTitle>
          <CardDescription className="flex flex-wrap gap-3">
            {Object.entries(CELL).map(([k, c]) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className={cn("size-2.5 rounded-sm", c)} /> {k}
              </span>
            ))}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <div className="min-w-[720px] space-y-1">
            <div className="grid grid-cols-[180px_repeat(14,1fr)] gap-1 text-[10px] text-muted-foreground">
              <span />
              {days.map((d) => (
                <span key={d} className="text-center">
                  {weekday(d).slice(0, 2)} {Number(d.slice(8))}
                </span>
              ))}
            </div>
            {staffIds.map((id) => (
              <div key={id} className="grid grid-cols-[180px_repeat(14,1fr)] items-center gap-1">
                <span className="truncate text-xs">{getStaff(id)?.name}</span>
                {days.map((d) => {
                  const rec = rows.find((r) => r.staffId === id && r.date === d)
                  return (
                    <Tooltip key={d}>
                      <TooltipTrigger asChild>
                        <span className={cn("h-5 rounded-sm", rec ? CELL[rec.status] : "bg-muted")} />
                      </TooltipTrigger>
                      <TooltipContent>
                        {formatDate(d)} · {rec?.status ?? "—"}
                        {rec?.checkIn && rec.checkIn !== "—" ? ` · in ${formatTime(rec.checkIn)}` : ""}
                      </TooltipContent>
                    </Tooltip>
                  )
                })}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  )
}
