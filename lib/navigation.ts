// Central navigation config: one definition drives the sidebar for all portals.
import {
  Activity,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  DatabaseZap,
  FileSignature,
  FileText,
  Gift,
  HardDrive,
  HeartPulse,
  LayoutDashboard,
  MailCheck,
  MessageCircle,
  MessageSquareText,
  MessagesSquare,
  Package,
  Pill,
  Receipt,
  Star,
  Stethoscope,
  Tags,
  TrendingUp,
  UserRound,
  Users,
  Boxes,
  Building,
  Wrench,
  type LucideIcon,
} from "lucide-react"
import { ROLE_LABELS } from "@/lib/format"
import type { PortalKey, Role } from "@/lib/types"

export interface NavItem {
  title: string
  /** Shown under the icon while the sidebar is collapsed, where the full title is too wide. */
  short?: string
  href: string
  icon: LucideIcon
  badge?: string
  /** Show a dot while the clinic has sent something unread. */
  chat?: boolean
  /** Pages listed in the second sidebar; `href` is then the first of them. */
  children?: NavItem[]
  /** Listed only for these roles. */
  only?: Role[]
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export interface PortalConfig {
  key: PortalKey
  name: string
  description: string
  base: string
  accent: string
  nav: NavGroup[]
}

const adminOperations = (base: string): NavGroup[] => [
  {
    label: "Dashboard",
    items: [
      { title: "Dashboard", href: base, icon: LayoutDashboard },
      { title: "Doctor dashboard", short: "Doctor", href: `${base}/doctor-dashboard`, icon: Stethoscope, only: ["doctor", "super_admin"] },
      { title: "Reception desk", short: "Reception", href: `${base}/front-desk`, icon: ClipboardCheck },
      { title: "Pharmacy", href: `${base}/pharmacy`, icon: Pill },
      { title: "Pipeline", href: `${base}/pipeline`, icon: TrendingUp },
      { title: "Appointments", href: `${base}/appointments`, icon: CalendarDays },
      { title: "Patients", href: `${base}/patients`, icon: Users },
    ],
  },
  {
    label: "Money",
    items: [
      { title: "Billing", href: `${base}/billing`, icon: Receipt },
      { title: "Packages", href: `${base}/packages`, icon: Package },
      { title: "Loyalty", href: `${base}/loyalty`, icon: Gift },
    ],
  },
  {
    label: "Clinic",
    items: [
      { title: "Inventory", href: `${base}/inventory`, icon: Boxes },
      {
        title: "Utility",
        href: `${base}/staff`,
        icon: Wrench,
        children: [
          { title: "Practice staff", href: `${base}/staff`, icon: Stethoscope },
          { title: "Pricing catalog", href: `${base}/procedures`, icon: Tags },
          { title: "Package catalog", href: `${base}/package-catalog`, icon: Package },
          { title: "Consent forms", href: `${base}/consent-forms`, icon: FileSignature },
          { title: "Chat templates", href: `${base}/chat-templates`, icon: MessageSquareText },
          { title: "WhatsApp templates", href: `${base}/whatsapp`, icon: MessageCircle },
          { title: "Bill & email", href: `${base}/bill-template`, icon: MailCheck },
          { title: "Storage", href: `${base}/storage`, icon: HardDrive },
        ],
      },
    ],
  },
  {
    label: "Engage & analyse",
    items: [
      { title: "Feedback", href: `${base}/feedback`, icon: Star },
      { title: "Reports", href: `${base}/reports`, icon: ChartColumn },
    ],
  },
]

export const PORTALS: Record<PortalKey, PortalConfig> = {
  patient: {
    key: "patient",
    name: "Patient Portal",
    description: "Appointments, bills, prescriptions, photos and diet charts — your records, only yours.",
    base: "/patient",
    accent: "from-sky-500/15 to-cyan-500/5",
    nav: [
      {
        label: "My health",
        items: [
          { title: "Overview", href: "/patient", icon: LayoutDashboard },
          { title: "Appointments", href: "/patient/appointments", icon: CalendarDays },
          { title: "Chat with clinic", short: "Chat", href: "/patient/chat", icon: MessagesSquare, chat: true },
          { title: "Medical records", short: "Records", href: "/patient/records", icon: FileText },
          { title: "Bills & packages", short: "Bills", href: "/patient/billing", icon: Receipt },
          { title: "Loyalty rewards", short: "Loyalty", href: "/patient/loyalty", icon: Gift },
          { title: "Feedback", href: "/patient/feedback", icon: Star },
          { title: "My profile", short: "Profile", href: "/patient/profile", icon: UserRound },
        ],
      },
    ],
  },
  doctor: {
    key: "doctor",
    name: "Doctor Portal",
    description: "Today's queue, schedule, patient charts, notes, prescriptions and consents.",
    base: "/doctor",
    accent: "from-emerald-500/15 to-teal-500/5",
    nav: [
      {
        label: "Clinical",
        items: [
          { title: "Today", href: "/doctor", icon: LayoutDashboard },
          { title: "Patient queue", short: "Queue", href: "/doctor/queue", icon: Activity, badge: "Live" },
          { title: "My schedule", short: "Schedule", href: "/doctor/schedule", icon: CalendarDays },
          { title: "My patients", short: "Patients", href: "/doctor/patients", icon: Users },
          { title: "Prescriptions", href: "/doctor/prescriptions", icon: ClipboardList },
        ],
      },
      {
        label: "Me",
        items: [
          { title: "Performance", href: "/doctor/performance", icon: HeartPulse },
          { title: "Profile & timings", short: "Profile", href: "/doctor/profile", icon: UserRound },
        ],
      },
    ],
  },
  "super-admin": {
    key: "super-admin",
    name: "Super Admin",
    description: "Clinic operations across every branch: front desk, billing, inventory, staff, reports, roles and migration.",
    base: "/super-admin",
    accent: "from-amber-500/15 to-orange-500/5",
    nav: [
      ...adminOperations("/super-admin"),
      {
        label: "Administration",
        items: [
          { title: "Branches", href: "/super-admin/branches", icon: Building },
          { title: "Data migration", short: "Migration", href: "/super-admin/migration", icon: DatabaseZap },
        ],
      },
    ],
  },
}

/** The clinic portal is shared by all staff. A doctor gets only the doctor dashboard; everyone else the full menu.
 * Hiding pages by permission (lib/access) belongs here once it is decided for the other roles. */
export function portalFor(key: PortalKey, role: Role | "patient"): PortalConfig {
  const portal = PORTALS[key]
  if (key !== "super-admin") return portal
  const listed = (i: NavItem) => (i.only ? i.only.some((r) => r === role) : role !== "doctor")
  return { ...portal, name: ROLE_LABELS[role], nav: portal.nav.map((g) => ({ ...g, items: g.items.filter(listed) })).filter((g) => g.items.length) }
}

const DOCTOR_HOME = "/super-admin/doctor-dashboard"
/** Where to send someone who may not open this page of the clinic portal. Doctors have their dashboard, and what it opens: patient charts and their own profile. */
export function redirectFor(key: PortalKey, role: Role | "patient", pathname: string) {
  if (key !== "super-admin" || role !== "doctor") return undefined
  return pathname === DOCTOR_HOME || pathname === "/super-admin/profile" || pathname.startsWith("/super-admin/patients/") ? undefined : DOCTOR_HOME
}

/** Every page of a portal, with second-sidebar pages in place of the item that opens them. */
export const pagesOf = (portal: PortalConfig) => portal.nav.flatMap((g) => g.items.flatMap((i) => i.children ?? [i]))
