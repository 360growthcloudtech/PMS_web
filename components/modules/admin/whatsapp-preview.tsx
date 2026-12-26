import { CheckCheck, ExternalLink, Phone, Reply } from "lucide-react"
import { ORGANISATION } from "@/lib/data"
import { withSample, type WaTemplate } from "@/lib/whatsapp"

const BUTTON_ICON = { link: ExternalLink, call: Phone, reply: Reply }

/** The message as it looks in WhatsApp, filled with a sample patient. */
export function WhatsAppPreview({ template: { header, body, footer, button } }: { template: WaTemplate }) {
  const Icon = button && BUTTON_ICON[button.kind]
  return (
    <div className="flex min-h-72 flex-1 flex-col bg-[#efeae2] text-[13px] text-slate-900">
      <div className="flex items-center gap-2.5 bg-[#075e54] px-3 py-2 text-white">
        <span className="grid size-8 place-items-center rounded-full bg-white text-xs font-semibold text-[#075e54]">{ORGANISATION.name[0]}</span>
        <div className="leading-tight">
          <p className="font-semibold">{ORGANISATION.name}</p>
          <p className="text-[11px] text-white/80">Business account</p>
        </div>
      </div>
      <div className="p-3">
        <div className="w-[92%] overflow-hidden rounded-xl rounded-tl-none bg-white shadow-sm">
          <div className="space-y-1 px-3 py-2 break-words whitespace-pre-wrap">
            {header && <p className="font-semibold">{withSample(header)}</p>}
            <p>{withSample(body)}</p>
            {footer && <p className="text-xs text-slate-500">{footer}</p>}
            <p className="flex items-center justify-end gap-1 text-[11px] text-slate-500">
              12:30 PM <CheckCheck className="size-3.5 text-sky-500" />
            </p>
          </div>
          {button && Icon && (
            <p className="flex items-center justify-center gap-1.5 border-t py-2 font-medium text-[#027eb5]">
              <Icon className="size-3.5" /> {button.label}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
