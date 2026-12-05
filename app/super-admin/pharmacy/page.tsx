import type { Metadata } from "next"
import { PharmacyDashboard } from "@/components/modules/admin/pharmacy"

export const metadata: Metadata = { title: "Pharmacy · Dispensing & Stock" }

export default function Page() {
  return <PharmacyDashboard base="/super-admin" />
}
