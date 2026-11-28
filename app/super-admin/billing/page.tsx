import type { Metadata } from "next"
import { BillingModule } from "@/components/modules/admin/billing"

export const metadata: Metadata = { title: "Billing" }

export default function Page() {
  return <BillingModule />
}
