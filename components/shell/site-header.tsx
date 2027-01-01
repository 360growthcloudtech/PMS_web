"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Suspense, useEffect, useState, useSyncExternalStore } from "react"
import { Bell, CircleAlert, CircleCheck, Info, MessagesSquare, Search } from "lucide-react"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { BranchScopeSelect } from "@/components/branch-scope-select"
import { useCurrentUser } from "@/components/current-user"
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { unreadFor, useChat } from "@/components/use-chat"
import { usePatients } from "@/components/use-patients"
import { inBranch, inFilter, notifications } from "@/lib/data"
import { pagesOf, type PortalConfig } from "@/lib/navigation"

/** Pages with the real data of the clinic. What the header still has as sample data, its branches, patients and notifications, is not shown on them. */
const REAL_PAGES = ["branches", "rooms", "staff", "treatments", "categories", "package-catalog", "consent-forms", "settings"].map((page) => `/super-admin/${page}`)
const useIsReal = () => REAL_PAGES.includes(usePathname())

function PageTitle({ portal }: { portal: PortalConfig }) {
  const pathname = usePathname()
  const items = pagesOf(portal)
  const match =
    items.find((i) => i.href === pathname) ??
    [...items].sort((a, b) => b.href.length - a.href.length).find((i) => i.href !== portal.base && pathname.startsWith(i.href))
  return <span className="truncate font-medium">{match?.title ?? portal.name}</span>
}

function BranchSwitcher() {
  const isReal = useIsReal()
  const { branch, setBranch, branchList, home } = useBranch()
  // A doctor works in one branch and sees only their own patients.
  const isDoctor = useCurrentUser().role === "doctor"
  if (isDoctor || isReal) return null
  return <BranchScopeSelect className="w-52 max-sm:hidden" value={branch} onChange={setBranch} groups within={home} branches={home === "all" ? branchList.filter((b) => b.status === "Active") : branchList} />
}

function GlobalSearch({ portal }: { portal: PortalConfig }) {
  const { levels } = useCurrentUser()
  const pagesOnly = useIsReal() || (!!levels && levels.patients !== "edit")
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const { branch } = useBranch()
  const patients = usePatients()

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

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-56 justify-start text-muted-foreground max-md:w-9 max-md:justify-center max-md:px-0 xl:w-64"
        onClick={() => setOpen(true)}
      >
        <Search />
        <span className="max-md:hidden">{pagesOnly ? "Search pages…" : "Search patients, pages…"}</span>
        <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[10px] max-md:hidden">⌘K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Search patients and pages">
        <Command>
          <CommandInput placeholder={pagesOnly ? "Type a page…" : "Type a name, UHID, phone or page…"} />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Pages">
              {pagesOf(portal).map((item) => {
                // Two pages may have the same name, such as the packages sold and those for sale.
                const within = portal.nav.flatMap((g) => g.items).find((i) => i.children?.includes(item))?.title
                return (
                  <CommandItem
                    key={item.href}
                    value={`${item.title} ${within ?? ""}`}
                    onSelect={() => {
                      setOpen(false)
                      router.push(item.href)
                    }}
                  >
                    <item.icon />
                    {item.title}
                    {within && <span className="ml-auto text-xs text-muted-foreground">{within}</span>}
                  </CommandItem>
                )
              })}
            </CommandGroup>
            <CommandGroup heading="Patients">
              {/* The search opens the full chart. */}
              {(pagesOnly ? [] : inBranch(patients, branch))
                .slice(0, 60)
                .map((p) => (
                  <CommandItem
                    key={p.id}
                    value={`${p.name} ${p.uhid} ${p.phone}`}
                    onSelect={() => {
                      setOpen(false)
                      router.push(`${portal.base}/patients/${p.id}`)
                    }}
                  >
                    <span>{p.name}</span>
                    <span className="ml-auto font-mono text-xs text-muted-foreground">{p.uhid}</span>
                  </CommandItem>
                ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}

/** Unread chats this user should answer, one row per patient, newest first. */
function useUnreadChats(portal: PortalConfig) {
  const chat = useChat()
  const patients = usePatients()
  const { branch } = useBranch()
  const { appointments } = useAppointments()
  const user = useCurrentUser()
  const unread = unreadFor(chat, "clinic").reverse()
  return [...new Set(unread.map((m) => m.patientId))].flatMap((id) => {
    const patient = patients.find((p) => p.id === id)
    const mine = user.role === "doctor" ? appointments.some((a) => a.patientId === id && a.doctorId === user.id) : inFilter(patient?.branchId ?? "", branch)
    if (!patient || !mine || (user.levels && user.levels.patients !== "edit")) return []
    const theirs = unread.filter((m) => m.patientId === id)
    return [{ id, name: patient.name, text: theirs[0].text, count: theirs.length, href: `${portal.base}/patients/${id}?tab=chat` }]
  })
}

function Notifications({ portal }: { portal: PortalConfig }) {
  const chats = useUnreadChats(portal)
  const waiting = chats.reduce((n, c) => n + c.count, 0)
  const [open, setOpen] = useState(false)
  const icon = { info: Info, warning: CircleAlert, success: CircleCheck }
  const tone = { info: "bg-sky-500/10 text-sky-600", warning: "bg-amber-500/10 text-amber-600", success: "bg-emerald-500/10 text-emerald-600" }
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={waiting ? `Notifications, ${waiting} unread chat messages` : "Notifications"} className="relative">
          <Bell />
          {waiting > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] leading-4 font-semibold text-white tabular-nums">{waiting}</span>
          ) : (
            <span className="absolute top-1 right-1 size-2 rounded-full bg-destructive" />
          )}
        </Button>
      </SheetTrigger>
      {/* Slides in over its whole width, without the usual fade. */}
      <SheetContent className="gap-0 duration-350 ease-[cubic-bezier(0.32,0.72,0,1)] data-[side=right]:w-full data-[side=right]:sm:max-w-md data-open:fade-in-100! data-open:slide-in-from-right-full! data-closed:fade-out-100! data-closed:slide-out-to-right-full!">
        <SheetHeader className="shrink-0 border-b bg-muted/50 py-3.5 pr-12">
          <SheetTitle className="flex items-center gap-2 font-semibold">
            Notifications <Badge variant="secondary">{notifications.length + chats.length} new</Badge>
          </SheetTitle>
          <SheetDescription className="sr-only">Unread messages and clinic updates</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {chats.length > 0 && (
            <section>
              <h3 className="px-4 pt-4 pb-1 text-xs font-medium text-muted-foreground">Messages</h3>
              <div className="divide-y">
                {chats.map((c) => (
                  <Link key={c.id} href={c.href} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-3 outline-none hover:bg-primary/5 focus-visible:bg-primary/10">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <MessagesSquare className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block text-sm font-medium">Message from {c.name}</span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{c.text}</span>
                    </span>
                    {c.count > 1 && <Badge>{c.count}</Badge>}
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section>
            <h3 className="px-4 pt-4 pb-1 text-xs font-medium text-muted-foreground">Updates</h3>
            <div className="divide-y">
              {notifications.map((n) => {
                const Icon = icon[n.kind]
                return (
                  <div key={n.id} className="flex gap-3 px-4 py-3">
                    <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone[n.kind]}`}>
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-medium">{n.title}</p>
                      <p className="text-xs text-muted-foreground">{n.description}</p>
                      <p className="text-[11px] text-muted-foreground">{n.time}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  )
}

const subscribeToSeconds = (onTick: () => void) => {
  const timer = setInterval(onTick, 1000)
  return () => clearInterval(timer)
}
const currentSecond = () => Math.floor(Date.now() / 1000)

const dateFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" })

/** Date and time from the visitor's browser. Empty on the server, which cannot know it. */
function LiveClock() {
  const second = useSyncExternalStore<number | null>(subscribeToSeconds, currentSecond, () => null)
  if (second === null) return null
  const now = new Date(second * 1000)
  return (
    <time dateTime={now.toISOString()} className="hidden text-xs whitespace-nowrap text-muted-foreground tabular-nums lg:inline">
      {dateFormat.format(now)} · <span className="font-medium text-foreground">{timeFormat.format(now)}</span>
    </time>
  )
}

export function SiteHeader({ portal }: { portal: PortalConfig }) {
  const isReal = useIsReal()
  return (
    <header className="print:hidden sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 rounded-t-xl border-b border-[#2D5F9A]/25 bg-[#DCEAF6]/95 px-4 backdrop-blur-md dark:border-[#6BC3B6]/20 dark:bg-[#132238]/95">
      {/* On phones this is the only way to open the navigation. */}
      <SidebarTrigger className="-ml-1 md:hidden" />
      <div className="flex min-w-0 items-center text-base">
        <Suspense fallback={<span className="font-medium">{portal.name}</span>}>
          <PageTitle portal={portal} />
        </Suspense>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <LiveClock />
        <GlobalSearch portal={portal} />
        <BranchSwitcher />
        {!isReal && <Notifications portal={portal} />}
      </div>
    </header>
  )
}
