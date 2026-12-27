// What the patient app shows, screen by screen: read by App control and drawn in its phone preview.
// The starting design is the one built into the app today (patient-app/src/screens/home).

export type SectionKind = "top" | "hero" | "categories" | "strip" | "booked" | "concerns" | "photo" | "doctors" | "assurances" | "videos" | "packages" | "results" | "voices" | "faq" | "message" | "clinics" | "support" | "signoff" | "tabs"

/** One banner, category, card or question. Which fields it uses depends on its section. */
export interface AppItem {
  id: string
  on: boolean
  title: string
  /** Second half of a headline, in italics. */
  accent?: string
  text?: string
  button?: string
  /** Where a tap leads; see `linksOf`. */
  link?: string
  image?: string
  image2?: string
  /** Label on the photo. */
  badge?: string
  /** What the filter buttons group by. */
  tag?: string
  duration?: string
  price?: number
  was?: number
  rating?: string
  count?: number
  slot?: string
  icon?: string
  video?: boolean
  phone?: string
  whatsapp?: string
  /** First and last day it shows (YYYY-MM-DD). */
  from?: string
  until?: string
}

export type Tone = "plain" | "ivory" | "mist"

export interface AppSection extends AppItem {
  kind: SectionKind
  subtitle?: string
  /** Link beside the heading. */
  action?: string
  tone?: Tone
  /** Filter buttons above the cards. */
  chips?: boolean
  columns?: "3" | "4"
  items: AppItem[]
}

export interface AppDesign {
  colour: string
  corners: "20" | "12" | "6"
  sections: AppSection[]
}

export type FieldKey = Exclude<keyof AppSection, "id" | "on" | "kind" | "items" | "count" | "slot">
export interface Field {
  key: FieldKey
  label: string
  type?: "text" | "long" | "photo" | "link" | "money" | "icon" | "switch" | "date" | "tone" | "columns"
  hint?: string
  max?: number
  /** Cannot be left empty. */
  must?: boolean
  /** Takes half the row. */
  half?: boolean
}

export interface KindSpec {
  label: string
  hint: string
  fields: Field[]
  /** Its cards, when it has any. `fixed`: they can be hidden but not added or deleted. */
  item?: { one: string; many: string; fields: Field[]; fixed?: boolean; /** Can be filled in from the pricing catalog. */ catalog?: boolean }
  /** Always first or last, so it cannot be moved. */
  pinned?: boolean
  /** Cannot be hidden. */
  always?: boolean
  /** More of these can be added, and deleted again. */
  extra?: boolean
}

const heading: Field = { key: "title", label: "Heading", max: 40, must: true }
const subtitle: Field = { key: "subtitle", label: "Line under the heading", max: 60 }
const action: Field = { key: "action", label: "Link beside the heading", max: 16, hint: "Leave empty for no link" }
const tone: Field = { key: "tone", label: "Background", type: "tone" }
const photo: Field = { key: "image", label: "Photo", type: "photo", must: true }
const name = (label: string, max = 40): Field => ({ key: "title", label, max, must: true })
const link: Field = { key: "link", label: "A tap opens", type: "link" }
const dates: Field[] = [
  { key: "from", label: "Show from", type: "date", half: true },
  { key: "until", label: "Show until", type: "date", half: true },
]
const banner: Field[] = [
  photo,
  { key: "title", label: "Headline", max: 24, must: true, half: true },
  { key: "accent", label: "Second line, in italics", max: 24, half: true },
  { key: "text", label: "Small text", max: 44 },
  { key: "button", label: "Button", max: 18, half: true, must: true },
  { ...link, half: true },
  ...dates,
]
const treatment = (tag: string): Field[] => [
  photo,
  name("Name"),
  { key: "price", label: "Price", type: "money", must: true, half: true },
  { key: "was", label: "Price before discount", type: "money", half: true },
  { key: "duration", label: "Time", max: 16, half: true },
  { key: "tag", label: tag, max: 20, half: true, hint: "Makes the filter buttons" },
]
const chips: Field = { key: "chips", label: "Filter buttons above the cards", type: "switch" }

export const KINDS: Record<SectionKind, KindSpec> = {
  top: {
    label: "Top bar and search",
    hint: "Clinic name, sign in and the search box",
    pinned: true,
    always: true,
    fields: [],
    item: { one: "search word", many: "search words", fields: [name("Search word", 28)] },
  },
  hero: { label: "Main banners", hint: "Large sliding photos at the top", pinned: true, fields: [], item: { one: "banner", many: "banners", fields: banner } },
  categories: {
    label: "Categories",
    hint: "The treatment groups a patient picks from",
    fields: [heading, { key: "columns", label: "In one row", type: "columns" }, { key: "chips", label: "“View all” at the end", type: "switch" }],
    item: { one: "category", many: "categories", fields: [photo, name("Name", 12)] },
  },
  strip: { label: "Offer strip", hint: "One dark line, such as a membership", extra: true, fields: [name("Name", 12), { key: "text", label: "Offer", max: 40, must: true }, link, ...dates] },
  booked: { label: "Most booked", hint: "Popular treatments with price and Book button", fields: [heading, subtitle, tone, chips], item: { one: "treatment", many: "treatments", fields: treatment("Group"), catalog: true } },
  concerns: {
    label: "Explore by concern",
    hint: "Treatments sorted by the problem they solve",
    fields: [heading, subtitle, action, tone, chips],
    item: { one: "treatment", many: "treatments", fields: [...treatment("Concern"), { key: "text", label: "What it does", type: "long", max: 160 }], catalog: true },
  },
  photo: { label: "Photo banner", hint: "One photo with a headline and a button", extra: true, fields: banner },
  doctors: {
    label: "Doctors",
    hint: "The next free time comes from the calendar",
    fields: [heading, action, tone],
    item: {
      one: "doctor",
      many: "doctors",
      fields: [{ ...photo, must: false }, name("Name"), { key: "text", label: "Speciality", max: 40 }, { key: "duration", label: "Experience", max: 12, half: true }, { key: "price", label: "Fee", type: "money", must: true, half: true }],
    },
  },
  assurances: { label: "Why trust us", hint: "Short promises with an icon", fields: [], item: { one: "promise", many: "promises", fields: [{ key: "icon", label: "Icon", type: "icon" }, name("Text", 24)] } },
  videos: {
    label: "Clinic videos",
    hint: "Short clips from the treatment room",
    fields: [heading, subtitle, tone],
    item: { one: "video", many: "videos", fields: [{ ...photo, label: "Cover photo" }, name("Name"), { key: "text", label: "Video link", max: 300, must: true, hint: "Address of the MP4 file" }, { key: "duration", label: "Length", max: 6, half: true }] },
  },
  packages: {
    label: "Packages",
    hint: "Several sessions sold together",
    fields: [heading, subtitle, action, tone],
    item: { one: "package", many: "packages", fields: [photo, name("Name", 24), { key: "text", label: "Sessions", max: 24, half: true }, { key: "badge", label: "Label on the photo", max: 14, half: true }] },
  },
  results: {
    label: "Before and after",
    hint: "Keep “Illustrative images” until the photos are of real patients who agreed",
    fields: [heading, subtitle, tone],
    item: { one: "result", many: "results", fields: [{ ...photo, label: "Before" }, { key: "image2", label: "After", type: "photo", must: true }, name("Treatment"), { key: "text", label: "Sessions", max: 24 }] },
  },
  voices: {
    label: "Patient reviews",
    hint: "Only real reviews, from patients who agreed",
    fields: [heading, action, tone],
    item: {
      one: "review",
      many: "reviews",
      fields: [photo, name("Patient"), { key: "tag", label: "Treatment", max: 40 }, { key: "text", label: "What they said", type: "long", max: 180, must: true }, { key: "rating", label: "Stars", max: 3, half: true }, { key: "video", label: "Has a video", type: "switch" }],
    },
  },
  faq: { label: "Common questions", hint: "Answers patients open with a tap", fields: [heading, tone], item: { one: "question", many: "questions", fields: [name("Question", 90), { key: "text", label: "Answer", type: "long", max: 300, must: true }] } },
  message: {
    label: "Message with button",
    hint: "A short invitation on a tinted card",
    extra: true,
    fields: [{ ...heading, label: "Headline" }, { key: "text", label: "Text", type: "long", max: 120 }, { key: "button", label: "Button", max: 26, must: true, half: true }, { ...link, half: true }, ...dates],
  },
  clinics: {
    label: "Clinics",
    hint: "Address, hours and a Call button",
    fields: [heading, tone],
    item: { one: "clinic", many: "clinics", fields: [name("Name", 30), { key: "text", label: "Address", max: 90, must: true }, { key: "tag", label: "Hours", max: 40 }, { key: "phone", label: "Phone", max: 20, must: true }] },
  },
  support: {
    label: "Help and contact",
    hint: "Call, WhatsApp or send a message",
    fields: [heading, { key: "text", label: "Hours", max: 40 }, { key: "phone", label: "Phone", max: 20, half: true, hint: "Empty hides Call" }, { key: "whatsapp", label: "WhatsApp", max: 20, half: true, hint: "Empty hides WhatsApp" }],
  },
  signoff: { label: "Logo at the end", hint: "Closes the page", fields: [name("Name under the logo", 30)] },
  tabs: { label: "Bottom menu", hint: "The bar that stays at the bottom of the app", pinned: true, always: true, fields: [], item: { one: "tab", many: "tabs", fixed: true, fields: [name("Name", 10)] } },
}

/** The app cannot work without this tab. */
export const HOME_TAB = "tab-home"

export const COLOURS = [
  { name: "Clinic blue", main: "#3D699E", dark: "#2B5180" },
  { name: "Teal", main: "#2D8C7F", dark: "#1B665C" },
  { name: "Plum", main: "#7A4A86", dark: "#5C3566" },
  { name: "Rose", main: "#A8506A", dark: "#86394F" },
  { name: "Charcoal", main: "#4A5361", dark: "#27303C" },
]

/** The app's photos that have the person on the right are cropped from that side. */
export const fromRight = (src: string) => /^\/app\/(cat-|promo)/.test(src)

export const PHOTOS = [
  { src: "/app/explore-facial.jpg", name: "Facial" },
  { src: "/app/ai-skin-scan.jpg", name: "Skin scan" },
  { src: "/app/cat-skin.jpg", name: "Skin" },
  { src: "/app/cat-hair.jpg", name: "Hair" },
  { src: "/app/cat-laser.jpg", name: "Laser" },
  { src: "/app/body-slimming.jpg", name: "Body" },
  { src: "/app/cat-wedding.jpg", name: "Bridal" },
  { src: "/app/promo-clinic.jpg", name: "Clinic" },
]
const [facial, scan, skin, hair, laser, body, bridal, clinic] = PHOTOS.map((p) => p.src)

/** Demo clips the app uses until the clinic has its own videos. */
const clip = (id: number) => `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`

const items = (prefix: string, list: Omit<AppItem, "id" | "on">[]): AppItem[] => list.map((i, n) => ({ id: `${prefix}-${n + 1}`, on: true, ...i }))
const section = (kind: SectionKind, rest: Partial<AppSection> = {}): AppSection => ({ id: kind, kind, on: true, title: "", items: [], ...rest })

export const APP_DESIGN: AppDesign = {
  colour: COLOURS[0].main,
  corners: "20",
  sections: [
    section("top", { items: items("word", ["HydraFacial", "Hair PRP", "Laser hair reduction", "Acne peel"].map((title) => ({ title }))) }),
    section("hero", {
      items: items("hero", [
        { title: "Healthy skin,", accent: "quietly radiant", text: "Clinical facials by skin experts", button: "See the facial", image: facial, link: "treatment:con-1" },
        { title: "Know your skin", accent: "before you treat it", text: "Complimentary AI skin scan", button: "Book a scan", image: scan, link: "book" },
        { title: "Wedding season,", accent: "beautifully planned", text: "Bridal skin and hair care", button: "Plan my care", image: bridal, link: "book" },
      ]),
    }),
    section("categories", {
      title: "What can we help with?",
      columns: "4",
      chips: true,
      items: items("cat", [
        { title: "Skin", image: skin },
        { title: "Hair", image: hair },
        { title: "Laser", image: laser },
        { title: "Body", image: body },
        { title: "Facials", image: facial },
        { title: "Peels", image: clinic },
        { title: "Bridal", image: bridal },
      ]),
    }),
    section("strip", { title: "Care+", text: "Save 15% on clinical packages", link: "packages" }),
    section("booked", {
      title: "Most booked",
      subtitle: "What patients choose most at our clinics",
      tone: "ivory",
      chips: true,
      items: items("mb", [
        { title: "Hydration Boost Facial + LED Recovery", tag: "Skin", duration: "1 hr 15 mins", price: 4799, was: 5999, image: facial },
        { title: "ClearSkin Laser & Pigment Peel", tag: "Skin", duration: "45 mins", price: 5499, was: 6499, image: skin },
        { title: "Double-Spin Hair PRP Density Booster", tag: "Hair", duration: "50 mins", price: 4999, was: 6200, image: hair },
        { title: "Soprano Ice Full Arm Laser LHR", tag: "Laser", duration: "40 mins", price: 3999, was: 4999, image: laser },
        { title: "Clinical Cryo Body Sculpting", tag: "Body", duration: "60 mins", price: 6499, was: 8200, image: body },
      ]),
    }),
    section("concerns", {
      title: "Explore by concern",
      subtitle: "Pick a concern to see what treats it",
      action: "View all",
      tone: "plain",
      chips: true,
      items: items("con", [
        { title: "Hydration Boost Facial", tag: "Dehydrated Skin", duration: "90 mins", price: 4799, was: 5999, rating: "4.74", count: 312, image: facial, text: "Hyaluronic acid infusion with gentle ultrasonic exfoliation, for moisture and an instant glow." },
        { title: "ClearSkin Laser Peel", tag: "Acne & Scars", duration: "45 mins", price: 5499, was: 6499, rating: "4.88", count: 186, image: scan, text: "Laser and brightening peel that refines post-acne marks, uneven tone and congested pores." },
        { title: "Hair PRP & Growth Therapy", tag: "Hair & PRP", duration: "50 mins", price: 4999, was: 6200, rating: "4.91", count: 274, image: body, text: "Platelet-rich plasma, led by MD dermatologists, to strengthen follicles and improve density." },
        { title: "Soprano Ice Laser LHR", tag: "Hair & PRP", duration: "60 mins", price: 3999, was: 5299, rating: "4.92", count: 428, image: body, text: "Triple-wavelength laser hair reduction with sapphire contact cooling." },
        { title: "Radiance Brightening Peel", tag: "Pigmentation", duration: "40 mins", price: 3600, was: 4200, rating: "4.81", count: 145, image: clinic, text: "Tranexamic and kojic clinical peel for melasma, sun spots and dull tone." },
        { title: "Clinical Cryo Body Sculpting", tag: "Body Contouring", duration: "60 mins", price: 6499, was: 8200, rating: "4.8", count: 96, image: body, text: "Non-surgical body contouring that uses controlled cooling on targeted areas." },
      ]),
    }),
    section("photo", { title: "Smooth skin,", accent: "all year round", text: "Laser hair reduction at ₹3,999", button: "See treatment", image: laser, link: "treatment:con-4" }),
    section("doctors", {
      title: "Meet your dermatologists",
      action: "See all",
      tone: "mist",
      items: items("doc", [
        { title: "Dr. Meera Kapoor", text: "Dermatology & Lasers", duration: "14+ yrs", price: 1800, rating: "4.9", count: 318, slot: "Today, 2:30 PM" },
        { title: "Dr. Sana Qureshi", text: "Laser & Aesthetics", duration: "11+ yrs", price: 1600, rating: "4.9", count: 194, slot: "Tomorrow, 10:30 AM" },
        { title: "Dr. Arjun Mehta", text: "Clinical Facials & Trichology", duration: "16+ yrs", price: 1500, rating: "4.8", count: 210, slot: "Tomorrow, 11:00 AM" },
      ]),
    }),
    section("assurances", { items: items("why", [{ title: "MD dermatologists", icon: "doctor" }, { title: "US-FDA approved", icon: "shield" }, { title: "CE certified protocols", icon: "badge" }]) }),
    section("videos", {
      title: "See how it works",
      subtitle: "Short looks inside the treatment room",
      tone: "plain",
      items: items("vid", [
        { title: "3-Step HydraFacial Glow", duration: "0:42", image: facial, text: clip(52146) },
        { title: "Q-Switch Laser Toning", duration: "0:36", image: laser, text: clip(52145) },
        { title: "Double-Spin Hair PRP", duration: "0:54", image: hair, text: clip(52160) },
        { title: "Salicylic Acne Peel", duration: "0:31", image: skin, text: clip(52151) },
      ]),
    }),
    section("packages", {
      title: "Packages",
      subtitle: "Plan several sessions together",
      action: "See all",
      tone: "plain",
      items: items("pk", [
        { title: "Glow Facial", text: "3 sessions", image: facial },
        { title: "Laser LHR", text: "6 sessions", badge: "Save 25%", image: laser },
        { title: "Hair PRP", text: "4 sessions", image: hair },
        { title: "Acne Peel", text: "4 sessions", image: skin },
        { title: "Bridal Care", text: "Package", badge: "Popular", image: bridal },
        { title: "Body Tone", text: "5 sessions", image: body },
      ]),
    }),
    section("results", {
      title: "Before and after",
      subtitle: "Illustrative images",
      tone: "plain",
      items: items("res", [
        { title: "Illumination Facial", text: "3 sessions", image: facial, image2: facial },
        { title: "Acne & Barrier Repair", text: "4 sessions", image: clinic, image2: clinic },
      ]),
    }),
    section("voices", {
      title: "Hear from our patients",
      action: "Rate a visit",
      tone: "ivory",
      items: items("rev", [
        { title: "Ananya Sharma", tag: "Hydration Boost Facial", rating: "5.0", video: true, image: bridal, text: "My skin felt plumper and calm right after the very first Hydration Boost session with Dr. Meera. Zero redness before my sister’s wedding." },
        { title: "Kabir Malhotra", tag: "Hair PRP & Growth Therapy", rating: "4.9", video: true, image: hair, text: "Shedding noticeably slowed by week 6 and crown density visibly improved. Every step was done by the doctor in a spotless room." },
        { title: "Priya Nair", tag: "ClearSkin Laser Peel", rating: "4.9", video: true, image: facial, text: "Post-acne marks faded smoothly over four visits without harsh peeling. The post-visit routine in the app kept everything simple." },
        { title: "Riya Malhotra", tag: "Hydration Boost Facial", rating: "5.0", image: facial, text: "Zero redness and instant glass-skin glow before my sister’s wedding. Dr. Meera explained every step clearly." },
        { title: "Karan Singhania", tag: "Hair PRP & Growth Therapy", rating: "5.0", image: body, text: "Very hygienic suites and painless numbing protocol. Noticeable hair density improvement by session 3." },
        { title: "Neha Parekh", tag: "ClearSkin Laser Peel", rating: "5.0", image: scan, text: "My post-acne marks faded smoothly without downtime. Transparent pricing and WhatsApp follow-up care." },
      ]),
    }),
    section("faq", {
      title: "Common questions",
      tone: "plain",
      items: items("faq", [
        { title: "Can I consult a dermatologist by video?", text: "Yes. Choose Video Call instead of In-Clinic when you pick your date and time." },
        { title: "Do I have to pay when I book?", text: "No. You can choose to pay at the clinic reception when you arrive." },
        { title: "How do I change or cancel a visit?", text: "Open Profile, then Appointments, and choose the visit to change." },
      ]),
    }),
    section("message", { title: "Not sure where to start?", text: "Talk it through with a dermatologist, in clinic or by video.", button: "Book a consultation", link: "book" }),
    section("clinics", {
      title: "Visit us",
      tone: "plain",
      items: items("loc", [
        { title: "Bandra West", text: "420 Pali Hill Plaza, Suite 200, Mumbai", tag: "Mon–Sat · 9:00 AM – 7:30 PM", phone: "+91 22 4890 8400" },
        { title: "Lower Parel", text: "1180 Peninsula Towers, Floor 3, Mumbai", tag: "Mon–Sat · 9:30 AM – 7:00 PM", phone: "+91 22 4890 8450" },
      ]),
    }),
    section("support", { title: "Need help? Contact us", text: "Mon–Sat · 9:00 AM – 7:30 PM", phone: "+91 22 4890 8400", whatsapp: "+91 22 4890 8400" }),
    section("signoff", { title: "Skinfinity Derma" }),
    section("tabs", {
      items: [
        { id: HOME_TAB, on: true, title: "Home", icon: "home" },
        { id: "tab-services", on: true, title: "Services", icon: "services" },
        { id: "tab-book", on: true, title: "Book", icon: "book" },
        { id: "tab-doctors", on: true, title: "Doctors", icon: "doctor" },
        { id: "tab-profile", on: true, title: "Profile", icon: "profile" },
      ],
    }),
  ],
}

export const newItem = (kind: SectionKind, id: string): AppItem => ({
  id,
  on: true,
  title: "",
  ...(kind === "hero" && { button: "Book now", link: "book" }),
  ...(kind === "assurances" && { icon: "shield" }),
  ...(kind === "voices" && { rating: "5.0" }),
})

export const newSection = (kind: SectionKind, id: string): AppSection => ({ ...section(kind), id, ...(kind !== "strip" && { button: "Book now" }), ...(kind === "photo" && { image: clinic }), link: "book" })

/** Everywhere a tap can lead. */
export function linksOf(design: AppDesign) {
  const from = (kind: SectionKind) => design.sections.find((s) => s.kind === kind)?.items.filter((i) => i.title.trim()) ?? []
  return [
    {
      group: "Pages",
      items: [
        { value: "book", label: "Book a visit" },
        { value: "services", label: "All services" },
        { value: "packages", label: "Packages" },
        { value: "doctors", label: "Doctors" },
        { value: "contact", label: "Contact us" },
      ],
    },
    { group: "Categories", items: from("categories").map((i) => ({ value: `category:${i.id}`, label: i.title })) },
    { group: "Treatments", items: from("concerns").map((i) => ({ value: `treatment:${i.id}`, label: i.title })) },
  ]
}

export type Showing = "on" | "off" | "soon" | "over"
export const showing = (i: AppItem, today: string): Showing => (!i.on ? "off" : i.from && i.from > today ? "soon" : i.until && i.until < today ? "over" : "on")

function missing(fields: Field[], item: AppItem | AppSection) {
  return fields.find((f) => f.must && !String((item as AppSection)[f.key] ?? "").trim())
}

/** The first thing to fix before this can be saved. Hidden parts are not checked. */
export function problemIn(design: AppDesign): { section: string; item?: string; text: string } | undefined {
  const links = new Set(linksOf(design).flatMap((g) => g.items.map((i) => i.value)))
  for (const s of design.sections.filter((x) => x.on)) {
    const { label, fields, item: cards } = KINDS[s.kind]
    const check = (i: AppItem, list: Field[], where: string, item?: string) => {
      const empty = missing(list, i)
      if (empty) return { section: s.id, item, text: `${where}: fill in “${empty.label}”` }
      if (list.some((f) => f.key === "link") && !links.has(i.link ?? "")) return { section: s.id, item, text: `${where}: choose what a tap opens` }
      if (i.from && i.until && i.from > i.until) return { section: s.id, item, text: `${where}: “Show until” is before “Show from”` }
      if (i.price && i.was && i.was <= i.price) return { section: s.id, item, text: `${where}: the price before discount must be higher` }
    }
    const own = check(s, fields, label)
    if (own) return own
    for (const i of cards ? s.items.filter((x) => x.on) : []) {
      const bad = check(i, cards!.fields, i.title.trim() ? `${label}, ${i.title}` : label, i.id)
      if (bad) return bad
    }
    if (cards && !s.items.some((i) => i.on)) return { section: s.id, text: `${label}: show at least one ${cards.one}, or hide the section` }
  }
}
