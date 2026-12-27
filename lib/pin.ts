export const PIN_LENGTH = 4
export const MAX_WRONG_PINS = 5
/** The screen locks after this time without work. */
export const LOCK_MINUTES = 15

// There is no server yet, so the PINs of this demo stay in this browser. The backend keeps only a hash of a PIN.
const KEY = "pms-demo-pins"
const pins = (): Record<string, string> => JSON.parse(localStorage.getItem(KEY) ?? "{}")

export const hasPin = (staffId: string) => !!pins()[staffId]
export const isPin = (staffId: string, pin: string) => pins()[staffId] === pin
export const savePin = (staffId: string, pin: string) => localStorage.setItem(KEY, JSON.stringify({ ...pins(), [staffId]: pin }))

/** 1111, 1234 and 4321 are what everybody tries first. */
export function isEasyPin(pin: string) {
  const steps = new Set([...pin].slice(1).map((digit, i) => Number(digit) - Number(pin[i])))
  return steps.size === 1 && [0, 1, -1].includes([...steps][0])
}
