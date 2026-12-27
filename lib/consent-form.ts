import { categoryKey } from "@/lib/categories"
import { procedures } from "@/lib/data/master"
import { fillText } from "@/lib/placeholders"
import type { Consent, ConsentSection, ConsentWording, Procedure } from "@/lib/types"

// Sample wording for the demo. A doctor and a lawyer must approve it before real use.

export type FormLanguage = NonNullable<Consent["details"]>["language"]
type Text = Record<FormLanguage, string>
type Lines = Record<FormLanguage, string[]>

export const FORM_LANGUAGES: { value: FormLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
]

interface Kind {
  about: Text
  risks: Lines
  care: Lines
}

const KINDS = {
  injection: {
    about: {
      en: "Small amounts of a product are injected into the skin or scalp with a fine needle.",
      hi: "एक महीन सुई से त्वचा या सिर की त्वचा में थोड़ी मात्रा में दवा डाली जाती है।",
    },
    risks: {
      en: ["Pain, redness, swelling or bruising for a few days", "Infection or allergic reaction", "Uneven result, or a need for more sessions", "Rarely, a blocked blood vessel or nerve weakness that needs urgent care"],
      hi: ["कुछ दिन दर्द, लाली, सूजन या नील", "संक्रमण या एलर्जी", "असमान नतीजा, या और सत्रों की ज़रूरत", "बहुत कम मामलों में रक्त नली का रुकना या नस की कमज़ोरी, जिसमें तुरंत इलाज चाहिए"],
    },
    care: {
      en: ["Do not rub or massage the area for 24 hours", "Avoid heavy exercise, alcohol and steam for 24 hours"],
      hi: ["24 घंटे तक उस जगह को न रगड़ें, न मालिश करें", "24 घंटे तक भारी कसरत, शराब और भाप से बचें"],
    },
  },
  surgery: {
    about: {
      en: "This is a minor surgical procedure done under local anaesthesia.",
      hi: "यह एक छोटी सर्जरी है, जो उस जगह को सुन्न करके की जाती है।",
    },
    risks: {
      en: ["Pain, swelling, bleeding or numbness", "Infection, scarring or slow healing", "Reaction to the anaesthetic", "Uneven result, or a need for a second procedure"],
      hi: ["दर्द, सूजन, खून आना या सुन्नपन", "संक्रमण, निशान या देर से भरना", "सुन्न करने वाली दवा से रिएक्शन", "असमान नतीजा, या दोबारा प्रक्रिया की ज़रूरत"],
    },
    care: {
      en: ["Take the medicines exactly as prescribed", "Keep the area clean and come for every follow-up"],
      hi: ["दवाइयाँ ठीक वैसे ही लें जैसे लिखी गई हैं", "उस जगह को साफ़ रखें और हर फ़ॉलो-अप पर आएँ"],
    },
  },
  skin: {
    about: {
      en: "The top layer of the skin is treated so that fresher skin can replace it.",
      hi: "त्वचा की ऊपरी परत का इलाज किया जाता है, ताकि उसकी जगह नई त्वचा आ सके।",
    },
    risks: {
      en: ["Redness, stinging, dryness or peeling for a few days", "Darker or lighter patches", "Infection, a flare of acne or cold sores", "Rarely, scarring"],
      hi: ["कुछ दिन लाली, जलन, रूखापन या त्वचा का छिलना", "त्वचा पर गहरे या हल्के धब्बे", "संक्रमण, मुँहासे या होंठों के छाले बढ़ना", "बहुत कम मामलों में निशान"],
    },
    care: {
      en: ["Use sunscreen and stay out of direct sun", "Do not pick or scrub the skin while it heals"],
      hi: ["सनस्क्रीन लगाएँ और सीधी धूप से बचें", "ठीक होने तक त्वचा को न नोचें, न रगड़ें"],
    },
  },
  laser: {
    about: {
      en: "Laser light is used on the skin. Several sessions are usually needed.",
      hi: "त्वचा पर लेज़र की रोशनी का इस्तेमाल होता है। आम तौर पर कई सत्र लगते हैं।",
    },
    risks: {
      en: ["Redness, warmth or swelling for a few hours or days", "Burns or blisters", "Darker or lighter patches", "Eye injury if the safety glasses are removed"],
      hi: ["कुछ घंटे या दिन लाली, गरमी या सूजन", "जलना या छाले", "त्वचा पर गहरे या हल्के धब्बे", "सुरक्षा चश्मा हटाने पर आँख को नुकसान"],
    },
    care: {
      en: ["Use sunscreen and avoid the sun for two weeks", "Do not wax or bleach the area between sessions"],
      hi: ["सनस्क्रीन लगाएँ और दो हफ़्ते धूप से बचें", "सत्रों के बीच उस जगह वैक्स या ब्लीच न करें"],
    },
  },
  drip: {
    about: {
      en: "A liquid medicine is given slowly into a vein through a drip.",
      hi: "ड्रिप से नस में धीरे-धीरे तरल दवा दी जाती है।",
    },
    risks: {
      en: ["Pain, swelling or bruising where the needle goes in", "Nausea, headache or dizziness", "Infection of the vein", "Rarely, a severe allergic reaction"],
      hi: ["सुई की जगह दर्द, सूजन या नील", "जी मिचलाना, सिरदर्द या चक्कर", "नस में संक्रमण", "बहुत कम मामलों में गंभीर एलर्जी"],
    },
    care: {
      en: ["Tell the staff at once if you feel unwell during the drip", "Drink enough water for the rest of the day"],
      hi: ["ड्रिप के दौरान तबीयत बिगड़े तो तुरंत स्टाफ़ को बताएँ", "बाकी दिन पर्याप्त पानी पिएँ"],
    },
  },
} satisfies Record<string, Kind>

const BY_PROCEDURE: Record<string, keyof typeof KINDS> = {
  "PR-05": "surgery",
  "PR-09": "skin",
  "PR-10": "surgery",
  "PR-16": "drip",
}
const BY_CATEGORY: Record<string, keyof typeof KINDS> = {
  Hair: "injection",
  Aesthetic: "injection",
  Skin: "skin",
  Laser: "laser",
  Wellness: "drip",
}

export const needsConsent = (p: Procedure) => p.active && p.roomType !== "Consultation"

const DECLARATION: Lines = {
  en: [
    "The procedure, its expected result, its risks and the other options were explained to me in a language I understand.",
    "I know that results differ from person to person and are not guaranteed.",
    "I have told the clinic about my allergies, illnesses, medicines and any pregnancy.",
    "I agree to this procedure of my own free will, and I can change my mind at any time before it starts.",
  ],
  hi: [
    "प्रक्रिया, उसका संभावित नतीजा, जोखिम और दूसरे विकल्प मुझे मेरी समझ की भाषा में बताए गए हैं।",
    "मैं जानता/जानती हूँ कि नतीजा हर व्यक्ति में अलग होता है और उसकी गारंटी नहीं है।",
    "मैंने अपनी एलर्जी, बीमारियों, दवाइयों और गर्भावस्था की जानकारी क्लिनिक को दे दी है।",
    "मैं अपनी मर्ज़ी से इस प्रक्रिया के लिए सहमति देता/देती हूँ, और शुरू होने से पहले कभी भी मना कर सकता/सकती हूँ।",
  ],
}

export const FORM_TEXT = {
  en: {
    about: "What will be done",
    risks: "Possible risks",
    care: "After the procedure",
    declaration: "I confirm that",
    agree: "I have read this form, or had it read to me, and I agree",
    photosRecord: "Photos may be taken for my medical record",
    photosShare: "The clinic may show my photos to others, for example in advertising",
    optional: "Your choice. Saying no does not affect the treatment.",
    patient: "Patient",
    procedure: "Procedure",
    doctor: "Doctor",
    signature: "Signature",
    confirmation: "Confirmation",
    otp: "Confirmed by OTP",
    signer: "Name of the person giving consent",
    relation: "Relation to patient",
    witness: "Witness name and signature",
    date: "Date",
    yes: "Yes",
    no: "No",
    data: "My data is used only for my care and as the Digital Personal Data Protection Act, 2023 allows.",
  },
  hi: {
    about: "क्या किया जाएगा",
    risks: "संभावित जोखिम",
    care: "प्रक्रिया के बाद",
    declaration: "मैं पुष्टि करता/करती हूँ कि",
    agree: "मैंने यह फ़ॉर्म पढ़ लिया है या मुझे पढ़कर सुनाया गया है, और मैं सहमत हूँ",
    photosRecord: "मेरे मेडिकल रिकॉर्ड के लिए फ़ोटो ली जा सकती हैं",
    photosShare: "क्लिनिक मेरी फ़ोटो दूसरों को दिखा सकता है, जैसे विज्ञापन में",
    optional: "यह आपकी मर्ज़ी है। मना करने से इलाज पर कोई असर नहीं पड़ेगा।",
    patient: "मरीज़",
    procedure: "प्रक्रिया",
    doctor: "डॉक्टर",
    signature: "हस्ताक्षर",
    confirmation: "पुष्टि",
    otp: "OTP से पुष्टि की गई",
    signer: "सहमति देने वाले का नाम",
    relation: "मरीज़ से रिश्ता",
    witness: "गवाह का नाम और हस्ताक्षर",
    date: "तारीख",
    yes: "हाँ",
    no: "नहीं",
    data: "मेरी जानकारी सिर्फ़ मेरे इलाज के लिए और डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 के अनुसार इस्तेमाल होगी।",
  },
} satisfies Record<FormLanguage, Record<string, string>>

export interface ConsentTemplate extends ConsentWording {
  id: string
  name: string
  /** Treatments this form is for. The overall form has none: it covers whatever is left. */
  procedureIds: string[]
}

export const OVERALL_ID = "CF-ALL"

export const NEW_TITLE: Text = { en: "Consent form: {treatment}", hi: "सहमति पत्र: {treatment}" }

const each = (make: (l: FormLanguage) => string): Text => ({ en: make("en"), hi: make("hi") })
const section = (key: "about" | "risks" | "care" | "declaration", body: Text): ConsentSection => ({ id: key, heading: each((l) => FORM_TEXT[l][key]), body })
const bullets = (lines: Lines) => each((l) => `<ul>${lines[l].map((x) => `<li><p>${x}</p></li>`).join("")}</ul>`)
const wordingOf = ({ about, risks, care }: Kind): ConsentWording => ({
  title: NEW_TITLE,
  sections: [section("about", each((l) => `<p>${about[l]}</p>`)), section("risks", bullets(risks)), section("care", bullets(care)), section("declaration", bullets(DECLARATION))],
})

const kindOf = (p: Procedure) => BY_PROCEDURE[p.id] ?? BY_CATEGORY[categoryKey(p.category)]
const NAMES: Record<keyof typeof KINDS, string> = { injection: "Injections & fillers", surgery: "Minor surgery", skin: "Peels & facials", laser: "Laser treatments", drip: "IV drips" }

export const CONSENT_TEMPLATES: ConsentTemplate[] = [
  {
    id: OVERALL_ID,
    name: "Overall consent",
    procedureIds: [],
    ...wordingOf({
      about: {
        en: "I agree to be examined and treated at this clinic. The doctor will explain each treatment to me before it starts.",
        hi: "मैं इस क्लिनिक में जाँच और इलाज के लिए सहमत हूँ। हर इलाज शुरू होने से पहले डॉक्टर मुझे उसके बारे में बताएँगे।",
      },
      risks: {
        en: ["Pain, redness, swelling or bruising for a few days", "Infection or allergic reaction", "Uneven result, or a need for more sessions", "Rarely, scarring or a lasting change in skin colour"],
        hi: ["कुछ दिन दर्द, लाली, सूजन या नील", "संक्रमण या एलर्जी", "असमान नतीजा, या और सत्रों की ज़रूरत", "बहुत कम मामलों में निशान या त्वचा के रंग में स्थायी बदलाव"],
      },
      care: {
        en: ["Follow the instructions given after each treatment", "Call the clinic at once if anything feels wrong"],
        hi: ["हर इलाज के बाद दी गई सलाह मानें", "कुछ भी ठीक न लगे तो तुरंत क्लिनिक को फ़ोन करें"],
      },
    }),
  },
  ...(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => ({
    id: `CF-${k}`,
    name: NAMES[k],
    procedureIds: procedures.filter((p) => p.roomType !== "Consultation" && kindOf(p) === k).map((p) => p.id),
    ...wordingOf(KINDS[k]),
  })),
]

export type ConsentUse = "treatment" | "overall"

/** The form a patient signs for a treatment. */
export function formFor(procedureId: string, forms: ConsentTemplate[], use: ConsentUse) {
  const overall = forms.find((f) => f.id === OVERALL_ID)!
  return use === "overall" ? overall : (forms.find((f) => f.procedureIds.includes(procedureId)) ?? overall)
}

/** Whether the rich text has any words in it. */
export const hasText = (html: string) => !!html.replace(/<[^>]*>|&nbsp;/g, "").trim()

export const CONSENT_PLACEHOLDERS = [
  { key: "treatment", label: "Treatment" },
  { key: "patient", label: "Patient name" },
  { key: "doctor", label: "Doctor" },
  { key: "clinic", label: "Clinic" },
]

const BLANK = "____________"
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** The form for one patient: names filled in, with a line to write on where one is not known. */
export function fillWording(form: ConsentWording, values: Record<string, string | undefined>): ConsentWording {
  const safe = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v && escapeHtml(v)]))
  return {
    title: each((l) => fillText(form.title[l], values, BLANK)),
    sections: form.sections.map((s) => ({ id: s.id, heading: each((l) => fillText(s.heading[l], values, BLANK)), body: each((l) => fillText(s.body[l], safe, BLANK)) })),
  }
}

/** The form in one language; parts not translated yet show in English. */
export const inLanguage = (form: ConsentWording, l: FormLanguage) => ({
  title: form.title[l].trim() || form.title.en,
  sections: form.sections.map((s) => ({ id: s.id, heading: s.heading[l].trim() || s.heading.en, body: hasText(s.body[l]) ? s.body[l] : s.body.en })).filter((s) => s.heading || hasText(s.body)),
})

/** Top of every consent form. */
export interface Letterhead {
  logo: "full" | "symbol" | "custom" | "none"
  /** Uploaded picture, as a data URL. */
  picture?: string
  logoSize: "small" | "medium" | "large"
  address: string
}
export const LETTERHEAD: Letterhead = { logo: "full", logoSize: "medium", address: "{clinic}\n{address}\n{phone}" }
