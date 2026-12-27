"use client"

// The patient app's home page, drawn from the design. Sizes and colours follow
// patient-app/src/screens/home and patient-app/src/theme, so keep them in step.
import { useEffect, useRef, useState } from "react"
import { Inter, Playfair_Display } from "next/font/google"
import { ArrowRight, BatteryFull, ChevronDown, ChevronRight, ChevronUp, Clock, Headset, MapPin, MessageCircle, Phone, Play, Search, Signal, Star, Wifi } from "lucide-react"
import { APP_ICONS } from "@/components/modules/admin/app-icons"
import { BrandLogo } from "@/components/brand-logo"
import { COLOURS, fromRight, KINDS, showing, type AppDesign, type AppItem, type AppSection } from "@/lib/app-design"
import { TODAY } from "@/lib/data"
import { formatINR, initials } from "@/lib/format"
import { cn } from "@/lib/utils"

const inter = Inter({ subsets: ["latin"], variable: "--app-text" })
const playfair = Playfair_Display({ subsets: ["latin"], style: ["normal", "italic"], weight: "500", variable: "--app-display" })

const STAGE = 345
const HEADER = 162
/** The whole phone with its frame, in the app's own pixels. It is drawn full size, then scaled to the room there is. */
const PHONE = { width: 395, height: 860 }
const MAX_SCALE = 1.1

const T = {
  display: "[font-family:var(--app-display)] text-[32px] leading-[39px] tracking-[-0.3px] text-[#181C22]",
  heading: "[font-family:var(--app-display)] text-[23px] leading-[30px] tracking-[-0.2px] text-[#181C22]",
  title: "text-[15.5px] leading-[21px] font-semibold tracking-[-0.1px] text-[#181C22]",
  body: "text-[14px] leading-[21px] text-[#5C6470]",
  label: "text-[13.5px] leading-[18px] font-medium text-[#181C22]",
  caption: "text-[12.5px] leading-[17px] text-[#6A737F]",
  strong: "text-[12.5px] leading-[17px] font-semibold text-[#181C22]",
  price: "text-[16.5px] leading-[22px] font-bold tracking-[-0.2px] text-[#181C22]",
  button: "text-[14px] leading-[19px] font-semibold",
}

/** Where the head starts in each photo, and the colours the banner fades into. */
const FRAMES: Record<string, { ratio: number; head: number; ground: string; shade: string }> = {
  "/app/explore-facial.jpg": { ratio: 896 / 1200, head: 0.18, ground: "#DCD0BF", shade: "#2E2016" },
  "/app/ai-skin-scan.jpg": { ratio: 1200 / 896, head: 0.04, ground: "#E6E6E4", shade: "#17212E" },
  "/app/cat-wedding.jpg": { ratio: 1376 / 768, head: 0.03, ground: "#F1EBE6", shade: "#3A2523" },
}

function Photo({ src, className, children }: { src?: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-(--r) bg-(--tint)", className)}>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- may be a photo just uploaded
        <img src={src} alt="" draggable={false} className={cn("absolute inset-0 size-full object-cover", fromRight(src) && "object-right")} />
      )}
      {children}
    </div>
  )
}

function Button({ solid, children, className }: { solid?: boolean; children: React.ReactNode; className?: string }) {
  return <span className={cn(T.button, "flex min-h-11 items-center justify-center rounded-xl border px-[18px] text-center", solid ? "border-(--dark) bg-(--dark) text-white" : "border-(--line) bg-white text-(--dark)", className)}>{children}</span>
}

const Rail = ({ children, gap = 14 }: { children: React.ReactNode; gap?: number }) => (
  <div className="flex overflow-x-auto px-5 [scrollbar-width:none]" style={{ gap }}>
    {children}
  </div>
)

function Rating({ value, count }: { value?: string; count?: number }) {
  if (!value) return null
  return (
    <span className="flex shrink-0 items-center gap-1">
      <Star className="size-3.5 fill-[#F2A93B] text-[#F2A93B]" />
      <span className={T.strong}>{value}</span>
      {count && <span className={T.caption}>({count})</span>}
    </span>
  )
}

function Price({ price = 0, was }: AppItem) {
  const saving = was ? Math.round((1 - price / was) * 100) : 0
  return (
    <p className="flex flex-wrap items-baseline gap-x-[7px]">
      <span className={T.price}>{formatINR(price)}</span>
      {saving > 0 && (
        <>
          <span className={cn(T.caption, "line-through")}>{formatINR(was!)}</span>
          <span className={cn(T.strong, "text-[#2B7A4B]")}>{saving}% off</span>
        </>
      )}
    </p>
  )
}

const PlayBadge = () => (
  <span className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white/95">
    <Play className="ml-0.5 size-[15px] fill-[#181C22] text-[#181C22]" />
  </span>
)

interface PartProps {
  s: AppSection
  items: AppItem[]
  openItem?: string
}

function Heading({ s }: { s: AppSection }) {
  return (
    <div className="flex items-start gap-3 px-5">
      <div className="min-w-0 flex-1">
        <p className={cn(T.heading, "break-words")}>{s.title}</p>
        {s.subtitle && <p className={cn(T.body, "mt-0.5")}>{s.subtitle}</p>}
      </div>
      {s.action && (
        <span className="flex shrink-0 items-center gap-0.5 pt-[5px] text-[13.5px] leading-[18px] font-semibold text-(--main)">
          {s.action} <ChevronRight className="size-4" />
        </span>
      )}
    </div>
  )
}

/** Cards with filter buttons made from their tags. */
function Filtered({ s, items, all, children }: PartProps & { all: string; children: (items: AppItem[]) => React.ReactNode }) {
  const [picked, setPicked] = useState(all)
  const tags = [...new Set(items.flatMap((i) => (i.tag?.trim() ? [i.tag] : [])))]
  const tag = s.chips && tags.includes(picked) ? picked : all
  return (
    <>
      {s.chips && tags.length > 1 && (
        <Rail gap={8}>
          {[all, ...tags].map((t) => (
            <button key={t} type="button" tabIndex={-1} onClick={() => setPicked(t)} className={cn("min-h-10 shrink-0 rounded-full border px-[17px] text-[13.5px]! font-medium! whitespace-nowrap", t === tag ? "border-(--dark) bg-(--dark) text-white" : "border-[#D8D3CA] bg-white text-[#181C22]")}>
              {t}
            </button>
          ))}
        </Rail>
      )}
      {children(items.filter((i) => tag === all || i.tag === tag))}
    </>
  )
}

function Hero({ items, openItem }: PartProps) {
  const [at, setAt] = useState(0)
  const opened = items.findIndex((i) => i.id === openItem)
  // Follows the banner being edited until the dots are used, and again when another is opened.
  const [followed, setFollowed] = useState(opened)
  if (followed !== opened) {
    setFollowed(opened)
    if (opened >= 0) setAt(opened)
  }
  const index = Math.min(at, items.length - 1)
  const slide = items[index]
  if (!slide) return <div style={{ height: HEADER }} />
  const frame = FRAMES[slide.image ?? ""]
  const height = frame ? Math.max((STAGE + 14) / (1 - frame.head), 375 / frame.ratio) : STAGE + 14
  const top = frame ? HEADER - 14 - frame.head * height : HEADER - 14
  const ground = frame?.ground ?? "#EEF3F9"
  const shade = frame?.shade ?? "#17212E"
  const fade = HEADER + 60
  return (
    <div className="relative overflow-hidden" style={{ height: HEADER + STAGE, background: ground }}>
      {slide.image && (
        // eslint-disable-next-line @next/next/no-img-element -- may be a photo just uploaded
        <img key={slide.image} src={slide.image} alt="" draggable={false} className={cn("absolute right-0 max-w-none object-cover", fromRight(slide.image) && "object-right")} style={{ top, height, width: frame ? height * frame.ratio : "100%" }} />
      )}
      <div className="absolute inset-x-0 top-0" style={{ height: fade, background: `linear-gradient(to bottom, ${ground} ${Math.round((Math.max(top, HEADER * 0.35) / fade) * 100)}%, ${ground}00 100%)` }} />
      <div className="absolute inset-x-0 bottom-0 h-[270px]" style={{ background: `linear-gradient(to bottom, ${shade}00 0%, ${shade}C7 45%, ${shade}EB 100%)` }} />
      <div className="absolute inset-x-5 bottom-[58px] space-y-3">
        <p className={cn(T.display, "break-words text-white")}>
          {slide.title}
          {slide.accent && <em className="block text-[#F6DFB4]">{slide.accent}</em>}
        </p>
        <div className="flex items-center gap-3.5">
          <p className={cn(T.body, "min-w-0 flex-1 text-[#E3E7EC]")}>{slide.text}</p>
          {slide.button && <Button className="border-white">{slide.button}</Button>}
        </div>
      </div>
      {items.length > 1 && (
        <div className="absolute inset-x-0 bottom-[34px] flex justify-center">
          {items.map((i, n) => (
            <button key={i.id} type="button" tabIndex={-1} aria-label={`Banner ${n + 1}`} onClick={() => setAt(n)} className="px-[3px] py-1.5">
              <span className={cn("block h-1.5 rounded-full transition-all", n === index ? "w-5 bg-white" : "w-1.5 bg-white/50")} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Questions({ items, openItem }: PartProps) {
  const [open, setOpen] = useState<string | undefined>(items[0]?.id)
  return (
    <div className="divide-y divide-[#E9E4DB] px-5">
      {items.map((i) => {
        const expanded = i.id === (items.some((x) => x.id === openItem) ? openItem : open)
        const Icon = expanded ? ChevronUp : ChevronDown
        return (
          <div key={i.id}>
            <button type="button" tabIndex={-1} onClick={() => setOpen(expanded ? undefined : i.id)} className="flex min-h-14 w-full items-center gap-4 py-2 text-left">
              <span className={cn(T.title, "min-w-0 flex-1")}>{i.title}</span>
              <Icon className="size-5 shrink-0" />
            </button>
            {expanded && <p className={cn(T.body, "pr-9 pb-[18px]")}>{i.text}</p>}
          </div>
        )
      })}
    </div>
  )
}

function Body(props: PartProps) {
  const { s, items } = props
  switch (s.kind) {
    case "categories":
      return (
        <div className={cn("grid gap-y-4 px-[15px]", s.columns === "3" ? "grid-cols-3" : "grid-cols-4")}>
          {items.map((i) => (
            <div key={i.id} className="space-y-[7px] px-[5px]">
              <Photo src={i.image} className="aspect-square w-full rounded-[calc(var(--r)*0.8)]" />
              <p className={cn(T.label, "truncate text-center")}>{i.title}</p>
            </div>
          ))}
          {s.chips && (
            <div className="space-y-[7px] px-[5px]">
              <div className="grid aspect-square w-full place-items-center rounded-[calc(var(--r)*0.8)] bg-(--tint) text-(--dark)">
                <ArrowRight className="size-6" />
              </div>
              <p className={cn(T.label, "truncate text-center")}>View all</p>
            </div>
          )}
        </div>
      )
    case "strip":
      return (
        <div className="mx-5 flex min-h-14 items-center gap-3 rounded-[calc(var(--r)*0.8)] bg-[#131A24] pr-3 pl-[18px]">
          <span className="shrink-0 [font-family:var(--app-display)] text-[22px] leading-[30px] text-[#EBCB8B]">{s.title}</span>
          <span className="min-w-0 flex-1 truncate text-[13.5px] text-[#E3E7EC]">{s.text}</span>
          <ChevronRight className="size-5 shrink-0 text-[#EBCB8B]" />
        </div>
      )
    case "booked":
      return (
        <Filtered {...props} all="All">
          {(list) => (
            <Rail>
              {list.map((i) => (
                <div key={i.id} className="flex w-[204px] shrink-0 flex-col gap-3.5">
                  <div className="flex-1 space-y-1.5">
                    <Photo src={i.image} className="mb-3 h-[220px] w-full" />
                    <p className={cn(T.title, "line-clamp-2 min-h-[42px]")}>{i.title}</p>
                    {i.duration && (
                      <p className={cn(T.caption, "flex items-center gap-1.5")}>
                        <Clock className="size-3.5" /> {i.duration}
                      </p>
                    )}
                    <Price {...i} />
                  </div>
                  <Button>Book</Button>
                </div>
              ))}
            </Rail>
          )}
        </Filtered>
      )
    case "concerns":
      return (
        <Filtered {...props} all="All Concerns">
          {(list) => (
            <Rail gap={12}>
              {list.map((i) => (
                <div key={i.id} className="flex w-[161px] shrink-0 flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <Photo src={i.image} className="mb-2.5 aspect-[0.9] w-full" />
                    <p className={cn(T.title, "line-clamp-2 min-h-[42px]")}>{i.title}</p>
                    <p className={cn(T.caption, "line-clamp-2 min-h-[34px]")}>{i.text}</p>
                    <div className="flex flex-wrap items-center gap-x-2">
                      <Rating value={i.rating} count={i.count} />
                      <span className={T.caption}>{i.duration}</span>
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <Price {...i} />
                    <Button>Book</Button>
                  </div>
                </div>
              ))}
            </Rail>
          )}
        </Filtered>
      )
    case "photo":
      return (
        <Photo src={s.image} className="mx-5 bg-[#FBF7F0]">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#FBF7F0_38%,#FBF7F000_76%)]" />
          <div className="relative flex min-h-[212px] w-[58%] flex-col items-start justify-center gap-2 p-5">
            <p className="[font-family:var(--app-display)] text-[25px] leading-8 break-words text-[#181C22]">
              {s.title}
              {s.accent && <em className="block text-(--dark)">{s.accent}</em>}
            </p>
            {s.text && <p className={cn(T.body, "text-[#343D48]")}>{s.text}</p>}
            {s.button && (
              <Button solid className="mt-1.5">
                {s.button}
              </Button>
            )}
          </div>
        </Photo>
      )
    case "doctors":
      return (
        <Rail>
          {items.map((i) => (
            <div key={i.id} className="w-[310px] shrink-0 space-y-4 rounded-(--r) bg-white p-[18px]">
              <div className="flex items-center gap-3.5">
                <Photo src={i.image} className="grid size-19 place-items-center rounded-full bg-[#DFEAF4]">
                  {!i.image && <span className="[font-family:var(--app-display)] text-[25px] text-(--dark)">{initials(i.title.replace(/^Dr\.?\s*/, "") || "?")}</span>}
                </Photo>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className={cn(T.title, "truncate")}>{i.title}</p>
                  <p className={cn(T.body, "truncate")}>{i.text}</p>
                  <Rating value={i.rating} count={i.count} />
                </div>
              </div>
              <div className="flex justify-between gap-2.5 border-t border-[#E9E4DB] pt-3.5">
                {[
                  ["Next visit", i.slot ?? "From calendar", "text-[#2B7A4B]"],
                  ["Experience", i.duration || "–"],
                  ["Fee", formatINR(i.price ?? 0)],
                ].map(([label, value, colour]) => (
                  <div key={label}>
                    <p className={T.caption}>{label}</p>
                    <p className={cn(T.strong, colour)}>{value}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Rail>
      )
    case "assurances":
      return (
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-5 px-5">
          {items.map((i) => {
            const Icon = APP_ICONS[i.icon ?? ""] ?? APP_ICONS.shield
            return (
              <div key={i.id} className="flex w-[103px] flex-col items-center gap-2 text-center">
                <Icon className="size-6 text-(--main)" strokeWidth={1.7} />
                <p className={T.label}>{i.title}</p>
              </div>
            )
          })}
        </div>
      )
    case "videos":
      return (
        <Rail>
          {items.map((i) => (
            <Photo key={i.id} src={i.image} className="h-[264px] w-[168px]">
              <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#131A2400_45%,#131A24E0_100%)]" />
              <PlayBadge />
              <div className="absolute inset-x-3.5 bottom-3.5 space-y-0.5">
                <p className={cn(T.title, "line-clamp-2 text-white")}>{i.title}</p>
                <p className={cn(T.caption, "text-[#E3E7EC]")}>{i.duration}</p>
              </div>
            </Photo>
          ))}
        </Rail>
      )
    case "packages":
      return (
        <Rail>
          {items.map((i) => (
            <div key={i.id} className="w-[158px] shrink-0 space-y-[3px]">
              <Photo src={i.image} className="mb-2.5 size-[158px]">
                {i.badge && <span className={cn(T.strong, "absolute top-2.5 left-2.5 rounded-lg bg-white px-2.5 py-[5px]")}>{i.badge}</span>}
              </Photo>
              <p className={cn(T.title, "truncate")}>{i.title}</p>
              <p className={T.caption}>{i.text}</p>
            </div>
          ))}
        </Rail>
      )
    case "results":
      return (
        <Rail>
          {items.map((i) => (
            <div key={i.id} className="w-[310px] shrink-0 space-y-2.5">
              <div className="flex gap-0.5 overflow-hidden rounded-(--r)">
                {[
                  { label: "Before", src: i.image },
                  { label: "After", src: i.image2 },
                ].map(({ label, src }) => (
                  <Photo key={label} src={src} className="h-52 flex-1 rounded-none">
                    {/* The app darkens "before" while both halves are the same stock photo. */}
                    {label === "Before" && i.image === i.image2 && <span className="absolute inset-0 bg-[#704E323D]" />}
                    <span className={cn(T.strong, "absolute top-3 rounded-lg bg-white px-2.5 py-[5px]", label === "Before" ? "left-3" : "right-3")}>{label}</span>
                  </Photo>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2.5">
                <p className={T.title}>{i.title}</p>
                <p className={cn(T.caption, "shrink-0")}>{i.text}</p>
              </div>
            </div>
          ))}
        </Rail>
      )
    case "voices":
      return (
        <Rail>
          {items.map((i) => (
            <div key={i.id} className="w-[286px] shrink-0 overflow-hidden rounded-(--r) border border-[#E9E4DB] bg-white">
              <Photo src={i.image} className="h-[232px] rounded-none">
                {i.video && <PlayBadge />}
              </Photo>
              <div className="min-h-[172px] p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={cn(T.title, "truncate")}>{i.title}</p>
                    <p className={cn(T.caption, "truncate")}>{i.tag}</p>
                  </div>
                  <Rating value={i.rating} />
                </div>
                <div className="my-2 h-px bg-[#E9E4DB]" />
                <p className={cn(T.body, "line-clamp-4")}>{i.text}</p>
              </div>
            </div>
          ))}
        </Rail>
      )
    case "faq":
      return <Questions {...props} />
    case "message":
      return (
        <div className="mx-5 space-y-2.5 rounded-(--r) bg-(--tint) p-6">
          <p className="[font-family:var(--app-display)] text-[27px] leading-[34px] break-words text-[#181C22]">{s.title}</p>
          <p className={cn(T.body, "pb-2")}>{s.text}</p>
          <Button solid>{s.button}</Button>
        </div>
      )
    case "clinics":
      return (
        <div className="space-y-3 px-5">
          {items.map((i) => (
            <div key={i.id} className="flex items-center gap-3.5 rounded-(--r) border border-[#E9E4DB] p-4">
              <div className="min-w-0 flex-1 space-y-[5px]">
                <p className={T.title}>{i.title}</p>
                {[
                  { icon: MapPin, text: i.text },
                  { icon: Clock, text: i.tag },
                ].map(
                  ({ icon: Icon, text }, n) =>
                    text && (
                      <p key={n} className={cn(T.caption, "flex items-center gap-[7px]")}>
                        <Icon className="size-[15px] shrink-0" /> {text}
                      </p>
                    )
                )}
              </div>
              <Button>Call</Button>
            </div>
          ))}
        </div>
      )
    case "support": {
      const ways = [
        { icon: Phone, label: "Call", on: s.phone },
        { icon: MessageCircle, label: "WhatsApp", on: s.whatsapp },
      ].filter((w) => w.on?.trim())
      return (
        <div className="mx-5 space-y-[18px] rounded-(--r) bg-[#124942] p-5">
          <div className="flex items-center gap-3.5">
            <span className="grid size-[50px] shrink-0 place-items-center rounded-full bg-white/12 text-[#B7ECE3]">
              <Headset className="size-6" />
            </span>
            <div className="min-w-0">
              <p className={cn(T.heading, "text-white")}>{s.title}</p>
              <p className={cn(T.body, "text-[#B7ECE3]")}>{s.text}</p>
            </div>
          </div>
          {ways.length > 0 && (
            <div className="flex gap-2.5">
              {ways.map(({ icon: Icon, label }) => (
                <span key={label} className={cn(T.button, "flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-white text-[#124942]")}>
                  <Icon className="size-[17px]" /> {label}
                </span>
              ))}
            </div>
          )}
          <p className="flex items-center justify-center gap-0.5 text-[13.5px] font-semibold text-[#B7ECE3]">
            Send us a message <ChevronRight className="size-4" />
          </p>
        </div>
      )
    }
    case "signoff":
      return (
        <div className="flex flex-col items-center gap-1">
          <BrandLogo variant="mark" className="h-16 w-16 object-contain" />
          <p className="[font-family:var(--app-display)] text-[21px] leading-7 text-[#181C22]">{s.title}</p>
        </div>
      )
  }
}

export function AppPreview({ design, selected, openItem, onSelect }: { design: AppDesign; selected: string; /** Card being edited: shown even when it is hidden or out of its dates. */ openItem?: string; onSelect: (section: string) => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const room = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  const [solid, setSolid] = useState(false)
  const colour = COLOURS.find((c) => c.main === design.colour) ?? COLOURS[0]
  const part = (kind: AppSection["kind"]) => design.sections.find((s) => s.kind === kind)!
  const itemsOf = (s: AppSection) => s.items.filter((i) => showing(i, TODAY) === "on" || (s.id === selected && i.id === openItem))
  const top = part("top")
  const hero = part("hero")
  const tabs = part("tabs")
  const heroShown = hero.on || selected === hero.id

  useEffect(() => {
    const box = room.current
    if (!box) return
    const watch = new ResizeObserver(([{ contentRect: { width, height } }]) => setScale(Math.min(width / (PHONE.width + 8), height / PHONE.height, MAX_SCALE)))
    watch.observe(box)
    return () => watch.disconnect()
  }, [])

  // Brings the chosen section into view, unless it already is.
  useEffect(() => {
    const box = scroller.current
    const el = box?.querySelector<HTMLElement>(`[data-section="${selected}"]`)
    if (!box || !el) return
    // Measured on screen, where the phone is drawn smaller.
    const drawn = box.getBoundingClientRect()
    const y = (el.getBoundingClientRect().top - drawn.top) / (drawn.height / box.offsetHeight || 1)
    if (y < HEADER || y > box.clientHeight * 0.45) box.scrollTo({ top: box.scrollTop + y - HEADER - 14, behavior: "smooth" })
  }, [selected])

  const wrap = (s: AppSection, className: string, children: React.ReactNode, round = "rounded-xl") => {
    const state = showing(s, TODAY)
    const on = s.id === selected
    return (
      <div key={s.id} data-section={s.id} onClick={() => onSelect(s.id)} className={cn("group/part relative cursor-pointer", className)}>
        <div className={cn(state !== "on" && "opacity-45")}>{children}</div>
        <span aria-hidden className={cn("pointer-events-none absolute inset-0.5 z-10 transition-shadow", round, on ? "ring-3 ring-[#7C3AED]" : "group-hover/part:ring-2 group-hover/part:ring-[#7C3AED]/40")} />
        {on && (
          <span aria-hidden className={cn("pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 bg-[#7C3AED] px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-white", s.kind === "hero" ? "rounded-lg" : "top-0.5 rounded-b-lg")} style={s.kind === "hero" ? { top: HEADER + 6 } : undefined}>
            {KINDS[s.kind].label}
            {state !== "on" && ` · ${{ off: "hidden", soon: "not started", over: "ended" }[state]}`}
          </span>
        )}
      </div>
    )
  }

  const shown = design.sections.filter((s) => !KINDS[s.kind].pinned && (showing(s, TODAY) === "on" || s.id === selected))
  const first = part("clinics").items.find((i) => i.on)

  return (
    <div ref={room} className="relative size-full">
      <div
        role="group"
        aria-label="Phone preview"
        className={cn(inter.variable, playfair.variable, "absolute top-1/2 left-1/2 rounded-[56px] bg-linear-to-br from-[#5B6470] via-[#2A323D] to-[#6B7480] p-0.5 shadow-[0_24px_50px_-12px_#0F1B2B66] [font-family:var(--app-text)] select-none", !scale && "invisible")}
        style={{ width: PHONE.width, height: PHONE.height, transform: `translate(-50%, -50%) scale(${scale})`, "--main": colour.main, "--dark": colour.dark, "--tint": `color-mix(in srgb, ${colour.main} 9%, white)`, "--line": `color-mix(in srgb, ${colour.main} 45%, white)`, "--r": `${design.corners}px` } as React.CSSProperties}
      >
        {/* Side buttons */}
        <span aria-hidden className="absolute top-[150px] -left-[3px] h-8 w-[3px] rounded-l bg-[#3A434F]" />
        <span aria-hidden className="absolute top-[206px] -left-[3px] h-14 w-[3px] rounded-l bg-[#3A434F]" />
        <span aria-hidden className="absolute top-[274px] -left-[3px] h-14 w-[3px] rounded-l bg-[#3A434F]" />
        <span aria-hidden className="absolute top-[226px] -right-[3px] h-20 w-[3px] rounded-r bg-[#3A434F]" />
        <div className="relative size-full overflow-hidden rounded-[54px] border-8 border-[#0B0F15] bg-white">
          <div ref={scroller} onScroll={(e) => setSolid(e.currentTarget.scrollTop > 45)} className="relative h-full overflow-x-hidden overflow-y-auto [scrollbar-width:none]">
            {heroShown ? wrap(hero, "", <Hero s={hero} items={itemsOf(hero)} openItem={openItem} />, "bottom-6! rounded-t-[45px]") : <div style={{ height: HEADER }} />}
            <div className={cn("relative flex flex-col gap-9 rounded-t-3xl bg-white pt-7 pb-28", heroShown && "-mt-6")}>
              {shown.map((s) =>
                wrap(
                  s,
                  s.tone === "ivory" ? "bg-[#FBF7F0] py-7" : s.tone === "mist" ? "bg-(--tint) py-7" : "",
                  <div className="space-y-4">
                    {KINDS[s.kind].item && s.kind !== "assurances" && <Heading s={s} />}
                    <Body s={s} items={itemsOf(s)} openItem={s.id === selected ? openItem : undefined} />
                  </div>
                )
              )}
            </div>
          </div>

          <div onClick={() => onSelect(top.id)} className={cn("group/part absolute inset-x-0 top-0 z-20 cursor-pointer px-5 transition-colors", (solid || !heroShown) && "border-b border-[#E9E4DB] bg-white")} style={{ height: HEADER }}>
            <div className="flex h-[50px] items-center justify-between px-4 text-[14px] font-semibold text-[#181C22]">
              9:41
              <span className="flex items-center gap-1.5">
                <Signal className="size-4" /> <Wifi className="size-4" /> <BatteryFull className="size-5" />
              </span>
            </div>
            <div className="flex h-[54px] items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[17px] leading-[23px] font-semibold text-[#181C22]">
                  <MapPin className="size-[18px] shrink-0" /> <span className="truncate">{first ? `${first.title} Clinic` : "Clinic"}</span> <ChevronDown className="size-[17px] shrink-0" />
                </p>
                <p className="truncate pl-6 text-[12.5px] text-[#424A56]">{first?.text}</p>
              </div>
              <span className="shrink-0 rounded-full bg-[#131A24] px-4 py-[9px] text-[13.5px] leading-[18px] font-medium text-white">Sign in</span>
            </div>
            <div className="mt-[5px] flex h-12 items-center gap-[11px] rounded-[14px] border border-[#D8D3CA] bg-white px-4 text-[14px]">
              <Search className="size-[19px] text-[#181C22]" />
              <p className="min-w-0 truncate text-[#6A737F]">
                Search for <span className="font-medium text-[#181C22]">{(top.items.find((i) => i.id === openItem) ?? itemsOf(top)[0])?.title}</span>
              </p>
            </div>
            <span aria-hidden className={cn("pointer-events-none absolute inset-0.5 rounded-t-[45px] rounded-b-xl", selected === top.id ? "ring-3 ring-[#7C3AED]" : "group-hover/part:ring-2 group-hover/part:ring-[#7C3AED]/40")} />
          </div>

          <div onClick={() => onSelect(tabs.id)} className={cn("absolute inset-x-4 bottom-[18px] z-20 flex h-[66px] cursor-pointer rounded-full border border-white/75 bg-white/65 p-[5px] shadow-[0_6px_22px_#0F1B2B2E] backdrop-blur-xl", selected === tabs.id ? "ring-3 ring-[#7C3AED]" : "hover:ring-2 hover:ring-[#7C3AED]/40")}>
            {itemsOf(tabs).map((i, n) => {
              const Icon = APP_ICONS[i.icon ?? ""] ?? APP_ICONS.home
              return (
                <div key={i.id} className={cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full text-[11.5px] leading-[15px] font-medium text-[#343D48]", n === 0 && "bg-(--main)/16 font-bold text-(--dark)", !i.on && "opacity-45")}>
                  <Icon className={cn("size-[23px]", n === 0 && "fill-current")} strokeWidth={1.8} />
                  <span className="max-w-full truncate">{i.title}</span>
                </div>
              )
            })}
          </div>
          <span aria-hidden className="pointer-events-none absolute top-2.5 left-1/2 z-30 h-7 w-[98px] -translate-x-1/2 rounded-full bg-[#0B0F15]" />
          <span aria-hidden className="pointer-events-none absolute bottom-1.5 left-1/2 z-30 h-1 w-32 -translate-x-1/2 rounded-full bg-[#181C22]" />
        </div>
      </div>
    </div>
  )
}
