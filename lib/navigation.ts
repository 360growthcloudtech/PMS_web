// Central navigation config: one definition drives the sidebar.
import {
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  DatabaseZap,
  DoorOpen,
  FileSignature,
  Gift,
  HardDrive,
  LayoutDashboard,
  MailCheck,
  MessageCircle,
  MessageSquareText,
  Package,
  Pill,
  Receipt,
  Settings,
  Shapes,
  Smartphone,
  Star,
  Stethoscope,
  Tags,
  TrendingUp,
  Users,
  Boxes,
  Camera,
  Building,
  Wrench,
  KeyRound,
  UserCog,
  type LucideIcon,
} from "lucide-react"
import { ROLE_LABELS } from "@/lib/format"
import { pageFor, type UserLevels } from "@/lib/user-access"
import type { Role } from "@/lib/types"

export interface NavItem {
  title: string
  /** Shown where the full title is too wide: in the collapsed sidebar and in the line under the header. */
  short?: string
  href: string
  icon: LucideIcon
  /** Pages listed in the line under the header; `href` is then the first of them. */
  children?: NavItem[]
  /** Listed only for these roles. */
  only?: Role[]
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export interface PortalConfig {
  name: string
  base: string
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
      { title: "Clinic check", short: "Check", href: `${base}/clinic-check`, icon: Camera },
      {
        title: "Utility",
        href: `${base}/branches`,
        icon: Wrench,
        children: [
          { title: "Branches", href: `${base}/branches`, icon: Building },
          { title: "Rooms", href: `${base}/rooms`, icon: DoorOpen },
          { title: "Practice staff", short: "Staff", href: `${base}/staff`, icon: Stethoscope },
          { title: "Treatments", href: `${base}/treatments`, icon: Tags },
          { title: "Categories", href: `${base}/categories`, icon: Shapes },
          { title: "Packages", href: `${base}/package-catalog`, icon: Package },
          { title: "Consent forms", short: "Consents", href: `${base}/consent-forms`, icon: FileSignature },
          { title: "Chat templates", short: "Chat", href: `${base}/chat-templates`, icon: MessageSquareText },
          { title: "WhatsApp templates", short: "WhatsApp", href: `${base}/whatsapp`, icon: MessageCircle },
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

const PORTAL: PortalConfig = {
  name: "Super Admin",
  base: "/super-admin",
  nav: [
    ...adminOperations("/super-admin"),
    { label: "Patient app", items: [{ title: "App control", href: "/super-admin/app-control", icon: Smartphone, only: ["super_admin", "admin"] }] },
    {
      label: "User management",
      items: [
        { title: "Users", href: "/super-admin/clinic-users", icon: UserCog, only: ["super_admin"] },
        { title: "User roles", short: "Roles", href: "/super-admin/user-roles", icon: KeyRound, only: ["super_admin"] },
      ],
    },
    {
      label: "Administration",
      items: [
        { title: "Settings", href: "/super-admin/settings", icon: Settings, only: ["super_admin"] },
        { title: "Data migration", short: "Migration", href: "/super-admin/migration", icon: DatabaseZap },
      ],
    },
  ],
}

/** The clinic portal is shared by all staff. A doctor gets only the doctor dashboard, a user the pages their
 * access allows, everyone else the full menu.
 * Hiding pages by permission (lib/access) belongs here once it is decided for the other roles. */
export function portalFor(role: Role, levels?: UserLevels): PortalConfig {
  const open = (i: NavItem) => !levels || pageFor(i.href, levels) !== "no"
  const listed = (i: NavItem) => (i.only ? i.only.some((r) => r === role) : role !== "doctor") && (!!i.children || open(i))
  const items = (all: NavItem[]) =>
    all.filter(listed).flatMap((i): NavItem[] => {
      const children = i.children?.filter(open)
      return children ? (children.length ? [{ ...i, children, href: children[0].href }] : []) : [i]
    })
  return { ...PORTAL, name: ROLE_LABELS[role], nav: PORTAL.nav.map((g) => ({ ...g, items: items(g.items) })).filter((g) => g.items.length) }
}

const DOCTOR_HOME = "/super-admin/doctor-dashboard"
/** Where to send someone who may not open this page of the clinic portal. Doctors have their dashboard, and what it opens: patient charts and their own profile. */
export function redirectFor(role: Role, pathname: string) {
  if (role !== "doctor") return undefined
  return pathname === DOCTOR_HOME || pathname === "/super-admin/profile" || pathname.startsWith("/super-admin/patients/") ? undefined : DOCTOR_HOME
}

/** Every page of a portal, with the pages under the header in place of the item that opens them. */
export const pagesOf = (portal: PortalConfig) => portal.nav.flatMap((g) => g.items.flatMap((i) => i.children ?? [i]))
