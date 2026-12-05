"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense } from "react"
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
  SidebarRail,
} from "@/components/ui/sidebar"
import { CURRENT_USERS, ORGANISATION } from "@/lib/data"
import { initials } from "@/lib/format"
import { type NavGroup, type PortalConfig } from "@/lib/navigation"

function isActive(pathname: string, href: string, base: string) {
  if (href === base) return pathname === base
  return pathname === href || pathname.startsWith(`${href}/`)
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
              tooltip={item.title}
              isActive={pathname ? isActive(pathname, item.href, base) : false}
              className="data-[active=true]:bg-[#2D5F9A] data-[active=true]:text-white data-[active=true]:shadow-xs hover:bg-white/10"
            >
              <Link href={item.href}>
                <item.icon className="size-[18px] shrink-0" />
                <span>{item.title}</span>
              </Link>
            </SidebarMenuButton>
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
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="group-data-[collapsible=icon]:justify-center">
              <Link href="/">
                <div className="flex aspect-square size-10 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-xs group-data-[collapsible=icon]:size-10 group-data-[collapsible=icon]:p-1">
                  <BrandLogo variant="mark" className="h-8 w-8 object-contain" priority />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-white/15 text-white">{initials(user.name)}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium text-sidebar-foreground">{user.name}</span>
                    <span className="truncate text-xs text-sidebar-foreground/70">{user.subtitle}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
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
      <SidebarRail />
    </Sidebar>
  )
}
