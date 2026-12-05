import type { Metadata } from "next"
import { FrontDeskDashboard } from "@/components/modules/admin/front-desk"

export const metadata: Metadata = { title: "Front Desk · Reception & Live Queue" }

export default function Page() {
  return <FrontDeskDashboard base="/super-admin" />
}
