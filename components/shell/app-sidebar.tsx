"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense, useRef, useState } from "react"
import { ChevronsUpDown, LogOut, UserRound } from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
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
    <SidebarGroup key={group.label}>
      <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
      <SidebarMenu>
        {group.items.map((item) => (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              asChild
              isActive={pathname ? (item.children ?? [item]).some((i) => isActive(pathname, i.href, base)) : false}
              className="data-[active=true]:bg-[#2D5F9A] data-[active=true]:text-white data-[active=true]:shadow-xs hover:bg-white/10"
            >
              <Link href={item.href}>
                <item.icon />
                <span>{item.title}</span>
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
function ActiveNav({ portal }: { portal: PortalConfig }) {
  const pathname = usePathname()
  return <NavGroups groups={portal.nav} base={portal.base} pathname={pathname} />
}

export function AppSidebar({ portal }: { portal: PortalConfig }) {
  const user = CURRENT_USERS[portal.key]
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const dismissedByPointer = useRef(false)
  return (
    <Sidebar
      collapsible="icon"
      variant="inset"
      // Collapsed to icons; opens over the page on hover or keyboard focus and
      // stays open while the user menu is showing.
      peek={hovered || focused || menuOpen}
      className="z-40"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
    >
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/">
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
      <SidebarContent>
        <Suspense fallback={<NavGroups groups={portal.nav} base={portal.base} pathname={null} />}>
          <ActiveNav portal={portal} />
        </Suspense>
      </SidebarContent>
      <SidebarFooter>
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
                  <Link href={`/login/${portal.key}`}>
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
