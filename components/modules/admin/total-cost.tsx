import { formatINR } from "@/lib/format"
import { withTax } from "@/lib/tax"

/** What the patient pays, worked out while the price is typed. */
export function TotalCost({ price, gst }: { price: number; gst: number }) {
  return (
    <dl className="flex items-center justify-between gap-3 rounded-xl bg-linear-to-br from-primary to-sidebar px-4 py-2.5 text-white">
      <div>
        <dt className="text-sm font-semibold">Total cost</dt>
        <dd className="text-xs text-white/75">
          {formatINR(price)} + {gst ? `${formatINR(withTax(price, gst) - price)} GST` : "no tax"}
        </dd>
      </div>
      <dd className="text-xl font-semibold tabular-nums">{formatINR(withTax(price, gst))}</dd>
    </dl>
  )
}
