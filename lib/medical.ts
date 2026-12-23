/** Suggestions shown when recording a patient's medical profile. */
export const MEDICAL_HISTORY = ["Diabetes", "High blood pressure", "Heart disease", "Thyroid disorder", "Asthma", "PCOS", "Kidney disease", "Epilepsy", "Stroke", "Keloid tendency", "Pregnancy", "Mental health condition", "Jaundice", "Past surgery"]
export const NO_HISTORY = "No known conditions"
export const COMMON_ALLERGIES = ["Penicillin", "Lidocaine", "Latex", "Sulfa drugs", "Aspirin"]
export const NO_ALLERGIES = "None known"

export const allergyList = (allergies: string) => (allergies === NO_ALLERGIES ? [] : allergies.split(", ").filter(Boolean))
export const allergyText = (list: string[]) => list.join(", ") || NO_ALLERGIES
