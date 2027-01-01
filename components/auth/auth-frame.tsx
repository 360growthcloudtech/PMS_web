import Image from "next/image"
import { BrandLogo } from "@/components/brand-logo"
import { ORGANISATION } from "@/lib/data"
import { cn } from "@/lib/utils"
import desk from "@/public/login/desk.jpg"
import facial from "@/public/login/facial.jpg"
import treatment from "@/public/login/treatment.jpg"

/** Photos in soft leaf shapes. */
function Photos() {
  const frame = "relative overflow-hidden shadow-2xl shadow-black/25 ring-4 ring-white/15"
  return (
    <aside className="relative flex overflow-hidden bg-linear-to-br from-[#1d3f73] via-[#1f6f93] to-[#6fae5c] text-white max-lg:h-52 lg:flex-col lg:justify-center lg:gap-10 lg:p-12 xl:p-16">
      <div className="pointer-events-none absolute -top-32 -right-24 size-96 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 size-[28rem] rounded-full bg-lime-300/20 blur-3xl" />
      <div className="relative grid max-h-[36rem] min-h-0 w-full flex-1 gap-4 max-lg:absolute max-lg:inset-0 lg:grid-cols-[1.55fr_1fr] lg:grid-rows-2 lg:gap-5">
        <div className={cn(frame, "rounded-tl-[8rem] rounded-tr-3xl rounded-br-[8rem] rounded-bl-3xl max-lg:rounded-none max-lg:ring-0 lg:row-span-2")}>
          <Image src={facial} alt="" fill priority placeholder="blur" sizes="(min-width: 1024px) 34vw, 100vw" className="object-cover object-[38%_center] max-lg:object-[center_40%]" />
        </div>
        <div className={cn(frame, "rounded-tl-3xl rounded-tr-[5rem] rounded-br-3xl rounded-bl-[5rem] max-lg:hidden")}>
          <Image src={treatment} alt="" fill placeholder="blur" sizes="22vw" className="object-cover" />
        </div>
        <div className={cn(frame, "rounded-tl-[5rem] rounded-tr-3xl rounded-br-[5rem] rounded-bl-3xl max-lg:hidden")}>
          <Image src={desk} alt="" fill placeholder="blur" sizes="22vw" className="object-cover" />
        </div>
      </div>
      <div className="relative space-y-2 max-lg:hidden">
        <p className="text-4xl font-semibold tracking-tight text-balance xl:text-5xl">{ORGANISATION.tagline}</p>
        <p className="max-w-lg text-white/85">Appointments, patients, billing and pharmacy for every branch, in one place.</p>
      </div>
    </aside>
  )
}

/** The look of every page before the portal opens. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-card max-lg:grid-rows-[auto_1fr] lg:grid-cols-[1.15fr_1fr]">
      <Photos />
      <div className="flex items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex items-center gap-3">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl border bg-white shadow-xs">
              <BrandLogo variant="mark" className="size-12" priority />
            </span>
            <span className="text-lg font-semibold" aria-hidden>
              {ORGANISATION.name}
            </span>
          </div>
          {children}
        </div>
      </div>
    </main>
  )
}
