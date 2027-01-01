import type { Metadata } from "next"
import { SettingsModule } from "@/components/modules/super-admin/settings"

export const metadata: Metadata = { title: "Settings" }

export default function Page() {
  return <SettingsModule />
}
