// Why an email address, a website or a GSTIN is wrong. Empty is fine. The backend checks the same.
const DOMAIN = String.raw`([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}`
const EMAIL = new RegExp(String.raw`^[^\s@]+@${DOMAIN}$`, "i")
const WEBSITE = new RegExp(String.raw`^${DOMAIN}(/\S*)?$`, "i")
/** Starts with the number of the state: 01 to 38, 97 or 99. */
const GSTIN = /^(0[1-9]|[12]\d|3[0-8]|97|99)[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

export const emailProblem = (text: string) => (text.trim() && !EMAIL.test(text.trim()) ? "Enter a full address, such as name@clinic.com" : "")

/** As it is saved: "https://yourclinic.com/" is "yourclinic.com". */
export const savedWebsite = (text: string) => text.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "")
export const websiteProblem = (text: string) => (text.trim() && !WEBSITE.test(savedWebsite(text)) ? "Enter an address such as yourclinic.com" : "")

export function gstinProblem(text: string) {
  if (!text || GSTIN.test(text)) return ""
  return text.length === 15 ? "This is not a GSTIN. Check each letter and number" : `A GSTIN has 15 letters and numbers, you have ${text.length}`
}
