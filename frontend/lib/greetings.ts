import type { Language, Settings } from "./api"
import { GREETING, type TimeOfDay } from "./time"

export interface LanguageInfo {
  code: Language
  name: string // in English
  native: string // in itself
  hello: string
  greetings: Record<TimeOfDay, string>
}

/** The daily rotation, in order. Add a language here and to `Language` in the backend models. */
export const LANGUAGES: LanguageInfo[] = [
  {
    code: "en",
    name: "English",
    native: "English",
    hello: "Hello",
    greetings: GREETING,
  },
  {
    code: "es",
    name: "Spanish",
    native: "Español",
    hello: "Hola",
    greetings: {
      morning: "Buenos días",
      afternoon: "Buenas tardes",
      evening: "Buenas noches",
      night: "Buenas noches",
    },
  },
  {
    code: "ko",
    name: "Korean",
    native: "한국어",
    hello: "안녕하세요",
    greetings: {
      morning: "좋은 아침이에요",
      afternoon: "좋은 오후예요",
      evening: "좋은 저녁이에요",
      night: "잘 자요",
    },
  },
  {
    code: "tl",
    name: "Tagalog",
    native: "Tagalog",
    hello: "Kumusta",
    greetings: {
      morning: "Magandang umaga",
      afternoon: "Magandang hapon",
      evening: "Magandang gabi",
      night: "Magandang gabi",
    },
  },
  {
    code: "it",
    name: "Italian",
    native: "Italiano",
    hello: "Ciao",
    greetings: {
      morning: "Buongiorno",
      afternoon: "Buon pomeriggio",
      evening: "Buonasera",
      night: "Buonanotte",
    },
  },
  {
    code: "pt",
    name: "Portuguese",
    native: "Português",
    hello: "Olá",
    greetings: {
      morning: "Bom dia",
      afternoon: "Boa tarde",
      evening: "Boa noite",
      night: "Boa noite",
    },
  },
  {
    code: "zh",
    name: "Chinese",
    native: "中文",
    hello: "你好",
    greetings: {
      morning: "早上好",
      afternoon: "下午好",
      evening: "晚上好",
      night: "晚安",
    },
  },
]

export const languageInfo = (code: Language) =>
  LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]

/** Whole days since 1970-01-01 for a local YYYY-MM-DD, so the rotation turns at local midnight. */
function dayNumber(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** The language the rotation (or the fixed choice) gives for a day, ignoring "just for today". */
export function baseLanguage(s: Settings, isoDate: string): LanguageInfo {
  if (!s.greeting_rotate) return languageInfo(s.greeting_language)
  return LANGUAGES[dayNumber(isoDate) % LANGUAGES.length]
}

/** Today's greeting language: a same-day override wins, else the rotation or fixed choice. */
export function languageFor(s: Settings, isoDate: string): LanguageInfo {
  if (s.greeting_today && s.greeting_today_date === isoDate)
    return languageInfo(s.greeting_today)
  return baseLanguage(s, isoDate)
}
