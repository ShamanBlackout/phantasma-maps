export const DEFAULT_LOCALE = "en";

export const LOCALE_STORAGE_KEY = "phantasma-maps:locale";
export const LOCALE_PROMPT_DISMISSED_KEY =
  "phantasma-maps:locale-prompt-dismissed";

export const SUPPORTED_LOCALES = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "es", label: "Spanish", nativeLabel: "Español" },
  { code: "pt", label: "Portuguese (BR)", nativeLabel: "Português" },
  { code: "ko", label: "Korean", nativeLabel: "한국어" },
  { code: "ja", label: "Japanese", nativeLabel: "日本語" },
  { code: "zh", label: "Chinese (Simplified)", nativeLabel: "简体中文" },
];

export const SUPPORTED_LOCALE_CODES = SUPPORTED_LOCALES.map(
  (entry) => entry.code,
);

const SUPPORTED_LOCALE_SET = new Set(SUPPORTED_LOCALE_CODES);

export const COUNTRY_TO_LOCALE = {
  AR: "es",
  BO: "es",
  BR: "pt",
  CL: "es",
  CN: "zh",
  CO: "es",
  CR: "es",
  CU: "es",
  DO: "es",
  EC: "es",
  ES: "es",
  GT: "es",
  HN: "es",
  JP: "ja",
  KR: "ko",
  MX: "es",
  NI: "es",
  PA: "es",
  PE: "es",
  PR: "es",
  PT: "pt",
  PY: "es",
  SV: "es",
  TW: "zh",
  UY: "es",
  VE: "es",
};

export const TIMEZONE_TO_LOCALE = {
  "America/Argentina/Buenos_Aires": "es",
  "America/Bogota": "es",
  "America/Buenos_Aires": "es",
  "America/Caracas": "es",
  "America/Lima": "es",
  "America/Mexico_City": "es",
  "America/Santiago": "es",
  "America/Sao_Paulo": "pt",
  "Asia/Shanghai": "zh",
  "Asia/Seoul": "ko",
  "Asia/Taipei": "zh",
  "Asia/Tokyo": "ja",
  "Europe/Lisbon": "pt",
  "Europe/Madrid": "es",
};

export const PROMPT_COPY_BY_LOCALE = {
  es: {
    kicker: "Idioma detectado",
    title: "¿Ver PhantasmaMaps en Español?",
    body: "Traduce los controles, gráficos y detalles de billeteras manteniendo símbolos y direcciones en formato original.",
    switchCta: "Cambiar a Español",
    keepEnglish: "Mantener inglés",
    dismissAria: "Cerrar sugerencia de idioma",
  },
  pt: {
    kicker: "Idioma detectado",
    title: "Ver PhantasmaMaps em Português?",
    body: "Traduza os controles, gráficos e painéis de carteira mantendo tickers e endereços originais.",
    switchCta: "Mudar para Português",
    keepEnglish: "Manter em inglês",
    dismissAria: "Dispensar sugestão de idioma",
  },
  ko: {
    kicker: "언어 감지됨",
    title: "PhantasmaMaps를 한국어로 보시겠습니까?",
    body: "토큰 심볼과 지갑 주소는 그대로 유지하고 인터페이스와 분석 패널을 한국어로 번역합니다.",
    switchCta: "한국어로 전환",
    keepEnglish: "영어 유지",
    dismissAria: "언어 제안 닫기",
  },
  ja: {
    kicker: "言語を検出しました",
    title: "PhantasmaMaps を日本語で表示しますか？",
    body: "ティッカーやウォレットアドレスはそのままで、UIや分析パネルを日本語に切り替えます。",
    switchCta: "日本語に切り替え",
    keepEnglish: "英語のままにする",
    dismissAria: "言語の提案を閉じる",
  },
  zh: {
    kicker: "检测到语言",
    title: "是否将 PhantasmaMaps 切换为简体中文？",
    body: "保留代币符号和钱包地址原文，并将界面与分析面板切换为简体中文。",
    switchCta: "切换为简体中文",
    keepEnglish: "保持英文",
    dismissAria: "关闭语言提示",
  },
};

export function normalizeLocaleCode(rawCode) {
  const clean = String(rawCode || "")
    .trim()
    .toLowerCase();
  if (!clean) return null;
  if (SUPPORTED_LOCALE_SET.has(clean)) return clean;

  const base = clean.split(/[-_]/)[0];
  if (SUPPORTED_LOCALE_SET.has(base)) return base;
  return null;
}

export function getLocaleMeta(code) {
  const normalized = normalizeLocaleCode(code) || DEFAULT_LOCALE;
  return (
    SUPPORTED_LOCALES.find((entry) => entry.code === normalized) ||
    SUPPORTED_LOCALES[0]
  );
}

/**
 * Resolves a suggested non-English locale from browser preferences,
 * CDN country header, and client timezone hints.
 */
export function detectSuggestedLocale({
  browserLanguages = [],
  countryCode = null,
  timeZone = "",
} = {}) {
  const languages = Array.isArray(browserLanguages) ? browserLanguages : [];
  for (const rawLang of languages) {
    const normalized = normalizeLocaleCode(rawLang);
    if (normalized) {
      if (normalized === DEFAULT_LOCALE) {
        // Explicit English browser preference: still allow country header or
        // timezone hint below when the user is browsing from another country.
        break;
      }
      return { locale: normalized, source: "browser" };
    }
  }

  const normalizedCountry = String(countryCode || "")
    .trim()
    .toUpperCase();
  if (normalizedCountry && COUNTRY_TO_LOCALE[normalizedCountry]) {
    return {
      locale: COUNTRY_TO_LOCALE[normalizedCountry],
      source: "country",
      countryCode: normalizedCountry,
    };
  }

  const cleanTz = String(timeZone || "").trim();
  if (cleanTz && TIMEZONE_TO_LOCALE[cleanTz]) {
    return {
      locale: TIMEZONE_TO_LOCALE[cleanTz],
      source: "timezone",
    };
  }

  return null;
}
