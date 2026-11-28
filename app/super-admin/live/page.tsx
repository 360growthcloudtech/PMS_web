import type { Metadata } from "next"
import { LiveStatusModule } from "@/components/modules/admin/live"

export const metadata: Metadata = { title: "Live status" }

export default function Page() {
  return <LiveStatusModule base="/super-admin" />
}
