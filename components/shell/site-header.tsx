"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import { Bell, CircleAlert, CircleCheck, Info, Moon, Search, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { useBranch } from "@/components/branch-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { inBranch, notifications, patients } from "@/lib/data"
import { formatDate } from "@/lib/format"
import { TODAY } from "@/lib/data"
import type { PortalConfig } from "@/lib/navigation"

function PageTitle({ portal }: { portal: PortalConfig }) {
  const pathname = usePathname()
  const items = portal.nav.flatMap((g) => g.items)
  const match =
    items.find((i) => i.href === pathname) ??
    [...items].sort((a, b) => b.href.length - a.href.length).find((i) => i.href !== portal.base && pathname.startsWith(i.href))
  return <span className="truncate font-medium">{match?.title ?? portal.name}</span>
}

function BranchSwitcher() {
  const { branch, setBranch, allowAll, branchList } = useBranch()
  return (
    <Select value={branch} onValueChange={setBranch}>
      <SelectTrigger size="sm" className="w-52 max-sm:hidden">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {allowAll && <SelectItem value="all">All branches</SelectItem>}
        {branchList
          .filter((b) => b.status === "Active")
          .map((b) => (
            <SelectItem key={b.id} value={b.id}>
              {b.name} · {b.city}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  )
}

function GlobalSearch({ portal }: { portal: PortalConfig }) {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const { branch } = useBranch()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  const patientBase =
    portal.key === "doctor" ? "/doctor/patients" : "/super-admin/patients"

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-56 justify-start text-muted-foreground max-md:w-9 max-md:justify-center max-md:px-0 xl:w-64"
        onClick={() => setOpen(true)}
      >
        <Search />
        <span className="max-md:hidden">{portal.key === "patient" ? "Search pages…" : "Search patients, pages…"}</span>
        <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[10px] max-md:hidden">⌘K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Search patients and pages">
        <Command>
          <CommandInput placeholder={portal.key === "patient" ? "Type a page name…" : "Type a name, UHID, phone or page…"} />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Pages">
              {portal.nav.flatMap((g) =>
                g.items.map((item) => (
                  <CommandItem
                    key={item.href}
                    onSelect={() => {
                      setOpen(false)
                      router.push(item.href)
                    }}
                  >
                    <item.icon />
                    {item.title}
                  </CommandItem>
                ))
              )}
            </CommandGroup>
            {portal.key !== "patient" && (
              <CommandGroup heading="Patients">
                {inBranch(patients, branch)
                  .slice(0, 60)
                  .map((p) => (
                    <CommandItem
                      key={p.id}
                      value={`${p.name} ${p.uhid} ${p.phone}`}
                      onSelect={() => {
                        setOpen(false)
                        router.push(`${patientBase}/${p.id}`)
                      }}
                    >
                      <span>{p.name}</span>
                      <span className="ml-auto font-mono text-xs text-muted-foreground">{p.uhid}</span>
                    </CommandItem>
                  ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Toggle theme"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun className="dark:hidden" />
      <Moon className="hidden dark:block" />
    </Button>
  )
}

function Notifications() {
  const icon = { info: Info, warning: CircleAlert, success: CircleCheck }
  const tone = { info: "text-sky-600", warning: "text-amber-600", success: "text-emerald-600" }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Notifications" className="relative">
          <Bell />
          <span className="absolute top-1 right-1 size-2 rounded-full bg-destructive" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-sm font-semibold">Notifications</span>
          <Badge variant="secondary">{notifications.length} new</Badge>
        </div>
        <Separator />
        <div className="divide-y">
          {notifications.map((n) => {
            const Icon = icon[n.kind]
            return (
              <div key={n.id} className="flex gap-3 px-4 py-3">
                <Icon className={`mt-0.5 size-4 shrink-0 ${tone[n.kind]}`} />
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{n.title}</p>
                  <p className="text-xs text-muted-foreground">{n.description}</p>
                  <p className="text-[11px] text-muted-foreground">{n.time}</p>
                </div>
              </div>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function SiteHeader({ portal }: { portal: PortalConfig }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 rounded-t-xl border-b bg-background/85 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <Link href={portal.base} className="text-muted-foreground hover:text-foreground max-sm:hidden">
          {portal.name}
        </Link>
        <span className="text-muted-foreground max-sm:hidden">/</span>
        <Suspense fallback={<span className="font-medium">{portal.name}</span>}>
          <PageTitle portal={portal} />
        </Suspense>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden text-xs whitespace-nowrap text-muted-foreground xl:inline">{formatDate(TODAY)}</span>
        <GlobalSearch portal={portal} />
        {portal.key !== "patient" && <BranchSwitcher />}
        <Notifications />
        <ThemeToggle />
        <Button asChild variant="ghost" size="sm" className="max-sm:hidden">
          <Link href="/">Switch portal</Link>
        </Button>
      </div>
    </header>
  )
}
