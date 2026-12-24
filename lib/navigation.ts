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
  ShieldCheck,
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
import type { PortalKey } from "@/lib/types"

export interface NavItem {
  title: string
  href: string
  icon: LucideIcon
  badge?: string
  /** Show a dot while the clinic has sent something unread. */
  chat?: boolean
  /** Pages listed in the second sidebar; `href` is then the first of them. */
  children?: NavItem[]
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
    label: "Front desk",
    items: [
      { title: "Dashboard", href: base, icon: LayoutDashboard },
      { title: "Reception desk", href: `${base}/front-desk`, icon: ClipboardCheck },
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
          { title: "Consent forms", href: `${base}/consent-forms`, icon: FileSignature },
          { title: "Chat templates", href: `${base}/chat-templates`, icon: MessageSquareText },
          { title: "Bill & email", href: `${base}/bill-template`, icon: MailCheck },
          { title: "Storage", href: `${base}/storage`, icon: HardDrive },
        ],
      },
    ],
  },
  {
    label: "Engage & analyse",
    items: [
      { title: "WhatsApp", href: `${base}/whatsapp`, icon: MessageCircle },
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
          { title: "Chat with clinic", href: "/patient/chat", icon: MessagesSquare, chat: true },
          { title: "Medical records", href: "/patient/records", icon: FileText },
          { title: "Bills & packages", href: "/patient/billing", icon: Receipt },
          { title: "Loyalty rewards", href: "/patient/loyalty", icon: Gift },
          { title: "Feedback", href: "/patient/feedback", icon: Star },
          { title: "My profile", href: "/patient/profile", icon: UserRound },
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
          { title: "Patient queue", href: "/doctor/queue", icon: Activity, badge: "Live" },
          { title: "My schedule", href: "/doctor/schedule", icon: CalendarDays },
          { title: "My patients", href: "/doctor/patients", icon: Users },
          { title: "Prescriptions", href: "/doctor/prescriptions", icon: ClipboardList },
        ],
      },
      {
        label: "Me",
        items: [
          { title: "Performance", href: "/doctor/performance", icon: HeartPulse },
          { title: "Profile & timings", href: "/doctor/profile", icon: UserRound },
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
          { title: "Users & roles", href: "/super-admin/users", icon: ShieldCheck },
          { title: "Data migration", href: "/super-admin/migration", icon: DatabaseZap },
        ],
      },
    ],
  },
}

/** Every page of a portal, with second-sidebar pages in place of the item that opens them. */
export const pagesOf = (portal: PortalConfig) => portal.nav.flatMap((g) => g.items.flatMap((i) => i.children ?? [i]))
