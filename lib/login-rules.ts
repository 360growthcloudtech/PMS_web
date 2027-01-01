// The same rules as "Login" in the appsettings.json of the backend, which has the last word.
// Here they only help the person before anything is sent.

export const PIN_LENGTH = 4
export const CODE_LENGTH = 6
export const MIN_PASSWORD = 10
/** The screen locks after this time without work. */
export const LOCK_MINUTES = 15

export const isEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text.trim())

/** 1111, 1234 and 4321 are what everybody tries first. */
export function isEasyPin(pin: string) {
  const steps = new Set([...pin].slice(1).map((digit, i) => Number(digit) - Number(pin[i])))
  return steps.size === 1 && [0, 1, -1].includes([...steps][0])
}
