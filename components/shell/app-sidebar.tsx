"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense, useEffect, useRef, useState } from "react"
import { ChevronRight, ChevronsUpDown, LogOut, UserRound } from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
import { useCurrentUser } from "@/components/current-user"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { unreadFor, useChat } from "@/components/use-chat"
import { CURRENT_USERS, ORGANISATION } from "@/lib/data"
import { initials } from "@/lib/format"
import { type NavGroup, type PortalConfig } from "@/lib/navigation"

function isActive(pathname: string, href: string, base: string) {
  if (href === base) return pathname === base
  return pathname === href || pathname.startsWith(`${href}/`)
}

function ChatCount() {
  const count = unreadFor(useChat(), "patient", CURRENT_USERS.patient.id).length
  return count > 0 && <SidebarMenuBadge className="rounded-full bg-destructive px-1.5 text-white!">{count}</SidebarMenuBadge>
}

function NavGroups({ groups, base, pathname }: { groups: NavGroup[]; base: string; pathname: string | null }) {
  return groups.map((group) => (
    // Collapsed: name under the icon and a line between groups. Open: compact rows under group names.
    <SidebarGroup key={group.label} className="group-data-[collapsible=icon]:px-0.5 group-data-[collapsible=icon]:py-3 group-data-[collapsible=icon]:first:pt-1 group-data-[collapsible=icon]:not-first:border-t group-data-[collapsible=icon]:not-first:border-white/10">
      <SidebarGroupLabel className="pl-[18px] group-data-[collapsible=icon]:sr-only">{group.label}</SidebarGroupLabel>
      <SidebarMenu className="group-data-[collapsible=icon]:gap-1">
        {group.items.map((item) => (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              asChild
              isActive={pathname ? (item.children ?? [item]).some((i) => isActive(pathname, i.href, base)) : false}
              className="relative pl-[18px] transition-none group-data-[collapsible=icon]:h-[46px] group-data-[collapsible=icon]:w-full! group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-1 group-data-[collapsible=icon]:p-0 data-[active=true]:bg-[#2D5F9A] data-[active=true]:text-white data-[active=true]:shadow-xs hover:bg-white/10"
            >
              <Link href={item.href} aria-label={item.title}>
                <item.icon />
                {/* Opens a second sidebar. */}
                {item.children && <ChevronRight aria-hidden className="absolute top-1/2 right-2 size-4! -translate-y-1/2 opacity-80 group-data-[collapsible=icon]:right-1 group-data-[collapsible=icon]:size-3!" />}
                <span className="hidden text-[10px] leading-3 font-medium whitespace-nowrap group-data-[collapsible=icon]:block">{item.short ?? item.title}</span>
                <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
              </Link>
            </SidebarMenuButton>
            {item.chat && <ChatCount />}
            {item.badge && (
              <SidebarMenuBadge>
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#9FE042] opacity-65" />
                  <span className="relative inline-flex size-2 rounded-full bg-[#9FE042]" />
                </span>
              </SidebarMenuBadge>
            )}
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  ))
}

/** Reads the pathname, so it sits inside Suspense for dynamic child routes. */
function ActiveNav({ portal, open }: { portal: PortalConfig; open: boolean }) {
  const pathname = usePathname()
  // The list is longer than the screen, so the open page may be out of sight.
  useEffect(() => {
    document.querySelector('[data-sidebar="content"] [data-active="true"]')?.scrollIntoView({ block: "nearest" })
  }, [pathname, open])
  return <NavGroups groups={portal.nav} base={portal.base} pathname={pathname} />
}

export function AppSidebar({ portal }: { portal: PortalConfig }) {
  const user = useCurrentUser()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const dismissedByPointer = useRef(false)
  const opening = useRef<ReturnType<typeof setTimeout>>(undefined)
  const open = hovered || focused || menuOpen
  useEffect(() => () => clearTimeout(opening.current), [])
  return (
    <Sidebar
      collapsible="icon"
      variant="inset"
      // Collapsed to icons; opens over the page on hover or keyboard focus and
      // stays open while the user menu is showing.
      peek={open}
      className="z-40"
      // The rows sit elsewhere once it is open, so a quick click on an icon must land before that.
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") opening.current = setTimeout(() => setHovered(true), 200)
      }}
      onPointerDown={() => clearTimeout(opening.current)}
      onPointerLeave={() => {
        clearTimeout(opening.current)
        setHovered(false)
      }}
      onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
    >
      <SidebarHeader className="pl-[15px]">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href={portal.base}>
                <div className="flex aspect-square size-10 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-xs">
                  <BrandLogo variant="mark" className="h-8 w-8 object-contain" priority />
                </div>
                <div className="grid min-w-0 flex-1 text-left text-sm leading-tight transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0">
                  <span className="truncate font-semibold text-sidebar-foreground">{ORGANISATION.name}</span>
                  <span className="truncate text-xs text-sidebar-foreground/70">{portal.name}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="mask-b-from-[calc(100%-1.25rem)] scroll-pb-6 pb-6">
        <Suspense fallback={<NavGroups groups={portal.nav} base={portal.base} pathname={null} />}>
          <ActiveNav portal={portal} open={open} />
        </Suspense>
      </SidebarContent>
      <SidebarFooter className="pl-[15px]">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="pr-2 pl-1 data-[state=open]:bg-sidebar-accent">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-white/15 text-white">{initials(user.name)}</AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0 flex-1 text-left text-sm leading-tight transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0">
                    <span className="truncate font-medium text-sidebar-foreground">{user.name}</span>
                    <span className="truncate text-xs text-sidebar-foreground/70">{user.subtitle}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="start"
                className="w-56"
                onPointerDownOutside={() => {
                  dismissedByPointer.current = true
                }}
                onCloseAutoFocus={(e) => {
                  // Returning focus after a click elsewhere would hold the sidebar open.
                  if (dismissedByPointer.current) e.preventDefault()
                  dismissedByPointer.current = false
                }}
              >
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate text-sm font-medium">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.subtitle}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={`${portal.base}/profile`}>
                    <UserRound />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={portal.key === "patient" ? "/login/patient" : "/"}>
                    <LogOut />
                    Logout
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
