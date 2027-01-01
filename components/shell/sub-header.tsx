"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Tip } from "@/components/ui/tooltip"
import type { PortalConfig } from "@/lib/navigation"
import { cn } from "@/lib/utils"

/**
 * Second-level menu under the header, shown while a page of a sidebar item with `children` is open.
 * All pages are always in one line without scrolling: with less room the names go under the icons, on a phone only the icons stay.
 */
export function SubHeader({ portal }: { portal: PortalConfig }) {
  const pathname = usePathname()
  const within = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const parent = portal.nav.flatMap((g) => g.items).find((i) => i.children?.some((c) => within(c.href)))
  if (!parent) return null
  return (
    <nav data-slot="sub-header" aria-label={parent.title} className="@container sticky top-14 z-10 flex h-14 shrink-0 items-center border-b bg-card/95 px-2 backdrop-blur-md md:px-6 print:hidden">
      <ul className="flex w-full gap-0.5 rounded-2xl bg-secondary/70 p-1 @5xl:gap-1">
        {parent.children?.map((c) => {
          const isOpen = within(c.href)
          return (
            <li key={c.href} className="min-w-0 flex-auto">
              <Tip label={c.title} side="bottom">
                <Link
                  href={c.href}
                  aria-label={c.title}
                  aria-current={isOpen ? "page" : undefined}
                  className={cn(
                    "group flex h-10 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] leading-none font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 @5xl:flex-row @5xl:gap-2 @5xl:px-2 @5xl:text-[13px]",
                    isOpen && "bg-linear-to-br from-primary to-sidebar text-white shadow-sm hover:text-white"
                  )}
                >
                  <c.icon className={cn("size-4 shrink-0 transition-colors group-hover:text-primary", isOpen && "text-chart-3 group-hover:text-chart-3")} aria-hidden />
                  <span className="hidden @2xl:inline">{c.short ?? c.title}</span>
                </Link>
              </Tip>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
