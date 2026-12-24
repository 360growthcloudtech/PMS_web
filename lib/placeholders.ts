/** Puts values into text like "Hi {patient}". Names without a value stay as they are, or become `missing`. */
export const fillText = (text: string, values: Record<string, string | undefined>, missing?: string) => text.replace(/\{(\w+)\}/g, (all, key: string) => values[key] || (missing ?? all))
