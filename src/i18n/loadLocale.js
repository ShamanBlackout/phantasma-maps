import enMessages from "./locales/en.json";
import { DEFAULT_LOCALE, normalizeLocaleCode } from "./config";

const LOCALE_LOADERS = {
  es: () => import("./locales/es.json"),
  pt: () => import("./locales/pt.json"),
  ko: () => import("./locales/ko.json"),
  ja: () => import("./locales/ja.json"),
  zh: () => import("./locales/zh.json"),
};

const loadedMessagesCache = new Map([[DEFAULT_LOCALE, enMessages]]);

export function getCachedLocaleMessages(localeCode) {
  const normalized = normalizeLocaleCode(localeCode) || DEFAULT_LOCALE;
  return loadedMessagesCache.get(normalized) || enMessages;
}

export async function loadLocaleMessages(localeCode) {
  const normalized = normalizeLocaleCode(localeCode) || DEFAULT_LOCALE;
  if (loadedMessagesCache.has(normalized)) {
    return loadedMessagesCache.get(normalized);
  }

  const loader = LOCALE_LOADERS[normalized];
  if (!loader) {
    return enMessages;
  }

  const mod = await loader();
  const messages = mod?.default || enMessages;
  loadedMessagesCache.set(normalized, messages);
  return messages;
}

export { enMessages };
