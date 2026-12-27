import type { Metadata } from "next"
import { AppControlModule } from "@/components/modules/admin/app-control"

export const metadata: Metadata = { title: "App control" }

export default function Page() {
  return <AppControlModule />
}
