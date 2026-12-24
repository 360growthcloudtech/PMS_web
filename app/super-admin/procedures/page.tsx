import type { Metadata } from "next"
import { PricingModule } from "@/components/modules/admin/pricing"

export const metadata: Metadata = { title: "Pricing catalog" }

export default function Page() {
  return <PricingModule />
}
