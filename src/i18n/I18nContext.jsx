import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_PROMPT_DISMISSED_KEY,
  LOCALE_STORAGE_KEY,
  PROMPT_COPY_BY_LOCALE,
  SUPPORTED_LOCALES,
  detectSuggestedLocale,
  getLocaleMeta,
  normalizeLocaleCode,
} from "./config";
import {
  enMessages,
  getCachedLocaleMessages,
  loadLocaleMessages,
} from "./loadLocale";

function getByPath(messages, key) {
  if (!messages || typeof messages !== "object" || !key) return undefined;
  const segments = String(key).split(".");
  let current = messages;
  for (const segment of segments) {
    if (!current || typeof current !== "object") return undefined;
    current = current[segment];
  }
  return current;
}

export function interpolateMessage(template, params) {
  if (typeof template !== "string") return "";
  if (!params || typeof params !== "object") return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_match, token) => {
    const val = params[token];
    return val === undefined || val === null ? "" : String(val);
  });
}

export function translateKey(messages, key, params) {
  const raw = getByPath(messages, key) ?? getByPath(enMessages, key);
  if (typeof raw !== "string") {
    return key;
  }
  return interpolateMessage(raw, params);
}

function readInitialUrlLocale() {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeLocaleCode(params.get("lang"));
  } catch {
    return null;
  }
}

function readStoredLocale() {
  if (typeof window === "undefined") return null;
  try {
    return normalizeLocaleCode(
      window.localStorage.getItem(LOCALE_STORAGE_KEY),
    );
  } catch {
    return null;
  }
}

function readPromptDismissed() {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.localStorage.getItem(LOCALE_PROMPT_DISMISSED_KEY) === "true" ||
      window.localStorage.getItem(LOCALE_PROMPT_DISMISSED_KEY) === "1"
    );
  } catch {
    return false;
  }
}

function getBrowserLanguages() {
  if (typeof navigator === "undefined") return [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return navigator.languages;
  }
  return navigator.language ? [navigator.language] : [];
}

function getClientTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

const DEFAULT_CONTEXT_VALUE = {
  locale: DEFAULT_LOCALE,
  localeMeta: getLocaleMeta(DEFAULT_LOCALE),
  isLocaleLoading: false,
  supportedLocales: SUPPORTED_LOCALES,
  setLocale: () => {},
  t: (key, params) => translateKey(enMessages, key, params),
  suggestedLocale: null,
  acceptSuggestedLocale: () => {},
  dismissSuggestedLocale: () => {},
  reportDetectedCountry: () => {},
};

const I18nContext = createContext(DEFAULT_CONTEXT_VALUE);

export function I18nProvider({ children }) {
  const [urlLocaleOnBoot] = useState(() => readInitialUrlLocale());
  const [storedLocaleOnBoot] = useState(() => readStoredLocale());
  const [hasExplicitPreference, setHasExplicitPreference] = useState(() =>
    Boolean(readInitialUrlLocale() || readStoredLocale()),
  );
  const [isPromptDismissed, setIsPromptDismissed] = useState(() =>
    readPromptDismissed(),
  );
  const [detectedCountryCode, setDetectedCountryCode] = useState(null);

  const [locale, setLocaleState] = useState(
    () => urlLocaleOnBoot || storedLocaleOnBoot || DEFAULT_LOCALE,
  );
  const [messages, setMessages] = useState(() =>
    getCachedLocaleMessages(
      urlLocaleOnBoot || storedLocaleOnBoot || DEFAULT_LOCALE,
    ),
  );
  const [isLocaleLoading, setIsLocaleLoading] = useState(false);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale || DEFAULT_LOCALE;
    }
  }, [locale]);

  useEffect(() => {
    let active = true;
    const target = normalizeLocaleCode(locale) || DEFAULT_LOCALE;
    const cached = getCachedLocaleMessages(target);
    if (target === DEFAULT_LOCALE) {
      setMessages(enMessages);
      setIsLocaleLoading(false);
      return undefined;
    }

    if (cached && cached !== enMessages) {
      setMessages(cached);
    }

    setIsLocaleLoading(true);
    loadLocaleMessages(target)
      .then((loaded) => {
        if (!active) return;
        setMessages(loaded || enMessages);
      })
      .catch(() => {
        if (!active) return;
        setMessages(enMessages);
      })
      .finally(() => {
        if (!active) return;
        setIsLocaleLoading(false);
      });

    return () => {
      active = false;
    };
  }, [locale]);

  const setLocale = useCallback((nextCode, { persist = true } = {}) => {
    const normalized = normalizeLocaleCode(nextCode) || DEFAULT_LOCALE;
    setLocaleState(normalized);
    setHasExplicitPreference(true);
    if (persist && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, normalized);
      } catch {
        // Ignore storage write errors.
      }
    }
  }, []);

  const reportDetectedCountry = useCallback((countryCode) => {
    const clean = String(countryCode || "")
      .trim()
      .toUpperCase();
    if (!/^[A-Z]{2}$/.test(clean) || clean === "XX" || clean === "T1") {
      return;
    }
    setDetectedCountryCode((prev) => (prev === clean ? prev : clean));
  }, []);

  const suggestedLocale = useMemo(() => {
    if (hasExplicitPreference || isPromptDismissed || locale !== DEFAULT_LOCALE) {
      return null;
    }

    const candidate = detectSuggestedLocale({
      browserLanguages: getBrowserLanguages(),
      countryCode: detectedCountryCode,
      timeZone: getClientTimeZone(),
    });

    if (!candidate || candidate.locale === DEFAULT_LOCALE) {
      return null;
    }

    const promptCopy = PROMPT_COPY_BY_LOCALE[candidate.locale];
    if (!promptCopy) {
      return null;
    }

    return {
      ...candidate,
      meta: getLocaleMeta(candidate.locale),
      copy: promptCopy,
    };
  }, [detectedCountryCode, hasExplicitPreference, isPromptDismissed, locale]);

  const acceptSuggestedLocale = useCallback(() => {
    if (!suggestedLocale?.locale) return;
    setLocale(suggestedLocale.locale, { persist: true });
    setIsPromptDismissed(true);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LOCALE_PROMPT_DISMISSED_KEY, "true");
      } catch {
        // Ignore storage write errors.
      }
    }
  }, [setLocale, suggestedLocale]);

  const dismissSuggestedLocale = useCallback(() => {
    setIsPromptDismissed(true);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LOCALE_PROMPT_DISMISSED_KEY, "true");
        window.localStorage.setItem(LOCALE_STORAGE_KEY, DEFAULT_LOCALE);
      } catch {
        // Ignore storage write errors.
      }
    }
  }, []);

  const t = useCallback(
    (key, params) => translateKey(messages, key, params),
    [messages],
  );

  const contextValue = useMemo(
    () => ({
      locale,
      localeMeta: getLocaleMeta(locale),
      isLocaleLoading,
      supportedLocales: SUPPORTED_LOCALES,
      setLocale,
      t,
      suggestedLocale,
      acceptSuggestedLocale,
      dismissSuggestedLocale,
      reportDetectedCountry,
    }),
    [
      acceptSuggestedLocale,
      dismissSuggestedLocale,
      isLocaleLoading,
      locale,
      reportDetectedCountry,
      setLocale,
      suggestedLocale,
      t,
    ],
  );

  return (
    <I18nContext.Provider value={contextValue}>{children}</I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
