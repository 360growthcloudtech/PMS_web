import type { Metadata } from "next"
import { WhatsAppModule } from "@/components/modules/admin/whatsapp"

export const metadata: Metadata = { title: "WhatsApp automation" }

export default function Page() {
  return <WhatsAppModule />
}
