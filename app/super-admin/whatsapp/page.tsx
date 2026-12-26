import type { Metadata } from "next"
import { WhatsAppModule } from "@/components/modules/admin/whatsapp"

export const metadata: Metadata = { title: "WhatsApp templates" }

export default function Page() {
  return <WhatsAppModule />
}
