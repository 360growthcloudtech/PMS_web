import type { Metadata } from "next"
import { ChatTemplatesModule } from "@/components/modules/admin/chat-templates"

export const metadata: Metadata = { title: "Chat templates" }

export default function Page() {
  return <ChatTemplatesModule />
}
