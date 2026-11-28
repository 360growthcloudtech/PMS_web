import type { Metadata } from "next"
import { ReportsModule } from "@/components/modules/admin/reports"

export const metadata: Metadata = { title: "Reports" }

export default function Page() {
  return <ReportsModule />
}
