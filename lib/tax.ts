export const TAX_RATES = [
  { value: "0", label: "No tax" },
  { value: "5", label: "GST 5%" },
  { value: "12", label: "GST 12%" },
  { value: "18", label: "GST 18%" },
]
export const withTax = (price: number, gst: number) => Math.round(price * (1 + gst / 100))
