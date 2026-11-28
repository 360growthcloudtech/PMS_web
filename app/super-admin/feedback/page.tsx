import type { Metadata } from "next"
import { FeedbackModule } from "@/components/modules/admin/feedback"

export const metadata: Metadata = { title: "Feedback" }

export default function Page() {
  return <FeedbackModule />
}
