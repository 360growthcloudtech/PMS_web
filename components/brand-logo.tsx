import Image from "next/image"
import logoFull from "@/public/brand/logo.png"
import logoMark from "@/public/brand/logo-mark.png"
import { ORGANISATION } from "@/lib/data"
import { cn } from "@/lib/utils"

/**
 * Skinfinity Derma logo.
 * - `full`: the complete lockup (faces + wordmark + tagline).
 * - `mark`: the two faces only, for compact spots like the sidebar or favicon.
 *
 * The wordmark is navy/maroon, so on dark surfaces the full logo sits on a
 * white chip: always when `onDark`, otherwise only in dark mode.
 */
export function BrandLogo({
  variant = "full",
  onDark = false,
  className,
  priority,
}: {
  variant?: "full" | "mark"
  onDark?: boolean
  className?: string
  priority?: boolean
}) {
  if (variant === "mark") {
    return <Image src={logoMark} alt={ORGANISATION.name} className={cn("h-8 w-auto", className)} priority={priority} />
  }
  return (
    <span className={cn("inline-flex shrink-0 items-center", onDark ? "rounded-xl bg-white px-2.5 py-1.5 shadow-sm" : "dark:rounded-xl dark:bg-white dark:px-2.5 dark:py-1.5")}>
      <Image src={logoFull} alt={`${ORGANISATION.name} — ${ORGANISATION.tagline}`} className={cn("h-10 w-auto", className)} priority={priority} />
    </span>
  )
}
