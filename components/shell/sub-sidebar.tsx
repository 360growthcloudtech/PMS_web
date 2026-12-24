"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { PortalConfig } from "@/lib/navigation"
import { cn } from "@/lib/utils"

/** Second-level menu, shown while a page of a sidebar item with `children` is open. */
export function SubSidebar({ portal }: { portal: PortalConfig }) {
  const pathname = usePathname()
  const within = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const parent = portal.nav.flatMap((g) => g.items).find((i) => i.children?.some((c) => within(c.href)))
  if (!parent) return null
  return (
    <nav aria-label={parent.title} className="shrink-0 border-b bg-card/70 lg:w-56 lg:border-r lg:border-b-0 print:hidden">
      <div className="lg:sticky lg:top-14 lg:p-3">
        <p className="flex items-center gap-2 px-2 pt-1 pb-3 text-sm font-semibold max-lg:hidden">
          <parent.icon className="size-4 text-primary" /> {parent.title}
        </p>
        <ul className="flex gap-1 max-lg:overflow-x-auto max-lg:p-2 lg:flex-col">
          {parent.children?.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                aria-current={within(c.href) ? "page" : undefined}
                className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium whitespace-nowrap outline-none hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50", within(c.href) && "bg-primary text-primary-foreground hover:bg-primary")}
              >
                <c.icon className="size-4 shrink-0" />
                {c.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
