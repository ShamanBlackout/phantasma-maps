export const DEFAULT_SATURN_SWAP_BASE_URL = "https://ops.saturnx.cc/go/swap";
export const VALID_SATURN_SYMBOL_PATTERN = /^[A-Z0-9._-]{1,24}$/;

export function isValidSaturnSymbol(symbol) {
  const normalized = String(symbol || "").trim().toUpperCase();
  return VALID_SATURN_SYMBOL_PATTERN.test(normalized);
}

function normalizeListedSet(listedTokens) {
  if (!listedTokens) return null;
  const values =
    listedTokens instanceof Set
      ? [...listedTokens]
      : Array.isArray(listedTokens)
        ? listedTokens
        : [];
  const normalized = new Set();
  values.forEach((token) => {
    const symbol = String(token || "").trim().toUpperCase();
    if (VALID_SATURN_SYMBOL_PATTERN.test(symbol)) {
      normalized.add(symbol);
    }
  });
  return normalized.size ? normalized : null;
}

/**
 * Builds a validated HTTPS deep link to Saturn Operations for a confirmed listed token.
 * Returns null when the symbol is invalid, not confirmed on Saturn, or the base URL is unsafe.
 */
export function buildSaturnSwapUrl(
  tokenSymbol,
  { baseUrl = DEFAULT_SATURN_SWAP_BASE_URL, listedTokens } = {},
) {
  const symbol = String(tokenSymbol || "").trim().toUpperCase();
  if (!VALID_SATURN_SYMBOL_PATTERN.test(symbol)) {
    return null;
  }

  const confirmedSet = normalizeListedSet(listedTokens);
  if (!confirmedSet || !confirmedSet.has(symbol)) {
    return null;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(String(baseUrl || "").trim());
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname) {
    return null;
  }

  let fromSymbol = null;
  if (symbol !== "SOUL" && confirmedSet.has("SOUL")) {
    fromSymbol = "SOUL";
  } else if (symbol !== "KCAL" && confirmedSet.has("KCAL")) {
    fromSymbol = "KCAL";
  }

  parsedUrl.search = "";
  if (fromSymbol) {
    parsedUrl.searchParams.set("from", fromSymbol);
  }
  parsedUrl.searchParams.set("to", symbol);

  return parsedUrl.toString();
}
