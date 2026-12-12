import enMessages from "./locales/en.json";
import esMessages from "./locales/es.json";
import ptMessages from "./locales/pt.json";
import koMessages from "./locales/ko.json";
import jaMessages from "./locales/ja.json";
import zhMessages from "./locales/zh.json";
import {
  COUNTRY_TO_LOCALE,
  PROMPT_COPY_BY_LOCALE,
  SUPPORTED_LOCALES,
  TIMEZONE_TO_LOCALE,
  detectSuggestedLocale,
  normalizeLocaleCode,
} from "./config";
import { interpolateMessage, translateKey } from "./I18nContext";

function collectLeafKeys(obj, prefix = "", out = []) {
  for (const [key, value] of Object.entries(obj || {})) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      collectLeafKeys(value, path, out);
    } else {
      out.push([path, value]);
    }
  }
  return out;
}

const LOCALE_BUNDLES = {
  en: enMessages,
  es: esMessages,
  pt: ptMessages,
  ko: koMessages,
  ja: jaMessages,
  zh: zhMessages,
};

describe("i18n locale bundles & config", () => {
  test("all supported locales have 100% key parity and non-empty strings", () => {
    const baseEntries = collectLeafKeys(enMessages);
    const baseKeys = baseEntries.map(([key]) => key).sort();

    for (const { code } of SUPPORTED_LOCALES) {
      const bundle = LOCALE_BUNDLES[code];
      expect(bundle).toBeTruthy();

      const entries = collectLeafKeys(bundle);
      const keys = entries.map(([key]) => key).sort();

      expect(keys).toEqual(baseKeys);
      for (const [key, val] of entries) {
        expect(typeof val, `${code}.${key}`).toBe("string");
        expect(val.trim().length, `${code}.${key} should be non-empty`).toBeGreaterThan(0);
      }
    }
  });

  test("all non-English locales define complete TranslatePromptBanner copy", () => {
    for (const { code } of SUPPORTED_LOCALES) {
      if (code === "en") continue;
      const copy = PROMPT_COPY_BY_LOCALE[code];
      expect(copy, `Missing prompt copy for ${code}`).toBeTruthy();
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.switchCta.length).toBeGreaterThan(0);
      expect(copy.keepEnglish.length).toBeGreaterThan(0);
    }
  });

  test("normalizeLocaleCode normalizes BCP-47 tags and rejects unsupported codes", () => {
    expect(normalizeLocaleCode("en-US")).toBe("en");
    expect(normalizeLocaleCode("es-AR")).toBe("es");
    expect(normalizeLocaleCode("pt-BR")).toBe("pt");
    expect(normalizeLocaleCode("ko-KR")).toBe("ko");
    expect(normalizeLocaleCode("ja_JP")).toBe("ja");
    expect(normalizeLocaleCode("zh-CN")).toBe("zh");
    expect(normalizeLocaleCode("fr-FR")).toBeNull();
    expect(normalizeLocaleCode("")).toBeNull();
  });

  test("detectSuggestedLocale resolves browserLanguages > countryCode > timeZone", () => {
    expect(
      detectSuggestedLocale({
        browserLanguages: ["es-MX", "en-US"],
        countryCode: "JP",
        timeZone: "Asia/Seoul",
      }),
    ).toEqual({ locale: "es", source: "browser" });

    expect(
      detectSuggestedLocale({
        browserLanguages: ["en-US"],
        countryCode: "KR",
        timeZone: "Asia/Tokyo",
      }),
    ).toEqual({ locale: "ko", source: "country", countryCode: "KR" });

    expect(
      detectSuggestedLocale({
        browserLanguages: ["en-US"],
        countryCode: "US",
        timeZone: "America/Sao_Paulo",
      }),
    ).toEqual({ locale: "pt", source: "timezone" });

    expect(
      detectSuggestedLocale({
        browserLanguages: ["en-US"],
        countryCode: "US",
        timeZone: "America/Chicago",
      }),
    ).toBeNull();

    expect(COUNTRY_TO_LOCALE.BR).toBe("pt");
    expect(TIMEZONE_TO_LOCALE["Asia/Tokyo"]).toBe("ja");
  });

  test("interpolateMessage and translateKey substitute parameters and fall back cleanly", () => {
    expect(
      interpolateMessage("Showing {{count}} tracked tokens", { count: 4 }),
    ).toBe("Showing 4 tracked tokens");
    expect(
      translateKey(esMessages, "analytics.title", { symbol: "SOUL" }),
    ).toBe("Inteligencia de SOUL");
    expect(translateKey(enMessages, "non.existent.key")).toBe(
      "non.existent.key",
    );
  });
});
