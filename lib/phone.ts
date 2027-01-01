// Numbers of India: ten digits, shown with +91 in front.
const DIGITS = 10

/** Only the ten digits of what is typed or pasted, without "+91", "91" or "0" in front. */
export function typedPhone(text: string) {
  const digits = text.replace(/\D/g, "")
  const own = digits.startsWith("91") && (text.trim().startsWith("+") || digits.length === DIGITS + 2) ? digits.slice(2) : digits.length === DIGITS + 1 && digits.startsWith("0") ? digits.slice(1) : digits
  return own.slice(0, DIGITS)
}

/** A saved number for the form. One of another country stays whole until somebody types a new one. */
export const phoneForForm = (saved: string) => (isAbroad(saved) && !/^\s*\+\s*91/.test(saved) ? saved : typedPhone(saved))

export const isAbroad = (text: string) => text.trim().startsWith("+")

/** As it is saved: "+919876543210". Null when nothing was typed. */
export function savedPhone(text: string) {
  const digits = text.replace(/\D/g, "")
  return digits ? `${isAbroad(text) ? "+" : "+91"}${digits}` : null
}

/** Why the number is wrong. Empty is fine. A landline is ten digits too, with the code of the city and without the 0. */
export function phoneProblem(text: string, kind: "any" | "mobile") {
  const digits = text.replace(/\D/g, "")
  if (!text.trim()) return ""
  if (isAbroad(text)) return digits.length >= 8 && digits.length <= 15 ? "" : "Check the number and its country code"
  if (digits.length !== DIGITS) return `Enter ${DIGITS} digits, you have ${digits.length}`
  if (kind === "mobile" && !/^[6-9]/.test(digits)) return "A mobile number starts with 6, 7, 8 or 9"
  return digits.startsWith("0") ? "Leave out the 0 at the start" : ""
}
