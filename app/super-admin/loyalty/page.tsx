import type { Metadata } from "next"
import { LoyaltyModule } from "@/components/modules/admin/loyalty"

export const metadata: Metadata = { title: "Loyalty" }

export default function Page() {
  return <LoyaltyModule />
}
