import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FEATURE_TIPS_SEEN_STORAGE_KEY,
  INVESTIGATIONS_PROGRESS_STORAGE_KEY,
  LAST_VISIT_SNAPSHOT_STORAGE_KEY,
  RECENT_SEARCHES_STORAGE_KEY,
  WALLET_ALIASES_STORAGE_KEY,
  WATCHLIST_STORAGE_KEY,
} from "../config/appConfig";

const MAX_RECENT_SEARCHES = 6;

const DEFAULT_INVESTIGATIONS = {
  inspectWhale: false,
  exploreNetwork: false,
  personalizeOrCompare: false,
  dismissed: false,
};

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode access errors.
  }
}

/**
 * Manages persisted user personalization state (starred watchlist wallets,
 * custom wallet aliases, recent searches, quick investigations progress,
 * contextual feature tips, and per-token last-visit concentration deltas).
 */
export default function useWalletPersonalization() {
  const [watchlist, setWatchlist] = useState(() => {
    const stored = readJsonStorage(WATCHLIST_STORAGE_KEY, []);
    return Array.isArray(stored) ? stored : [];
  });

  const [walletAliases, setWalletAliases] = useState(() => {
    const stored = readJsonStorage(WALLET_ALIASES_STORAGE_KEY, {});
    return stored && typeof stored === "object" && !Array.isArray(stored)
      ? stored
      : {};
  });

  const [recentSearches, setRecentSearches] = useState(() => {
    const stored = readJsonStorage(RECENT_SEARCHES_STORAGE_KEY, []);
    return Array.isArray(stored) ? stored.slice(0, MAX_RECENT_SEARCHES) : [];
  });

  const [investigations, setInvestigations] = useState(() => {
    const stored = readJsonStorage(
      INVESTIGATIONS_PROGRESS_STORAGE_KEY,
      DEFAULT_INVESTIGATIONS,
    );
    return stored && typeof stored === "object" && !Array.isArray(stored)
      ? { ...DEFAULT_INVESTIGATIONS, ...stored }
      : DEFAULT_INVESTIGATIONS;
  });

  const [featureTipsSeen, setFeatureTipsSeen] = useState(() => {
    const stored = readJsonStorage(FEATURE_TIPS_SEEN_STORAGE_KEY, {});
    return stored && typeof stored === "object" && !Array.isArray(stored)
      ? stored
      : {};
  });

  // Snapshot stored at the start of the session before overwriting per token.
  const initialLastVisitMapRef = useRef(null);
  if (initialLastVisitMapRef.current === null) {
    const stored = readJsonStorage(LAST_VISIT_SNAPSHOT_STORAGE_KEY, {});
    initialLastVisitMapRef.current =
      stored && typeof stored === "object" && !Array.isArray(stored)
        ? stored
        : {};
  }

  useEffect(() => {
    writeJsonStorage(WATCHLIST_STORAGE_KEY, watchlist);
  }, [watchlist]);

  useEffect(() => {
    writeJsonStorage(WALLET_ALIASES_STORAGE_KEY, walletAliases);
  }, [walletAliases]);

  useEffect(() => {
    writeJsonStorage(RECENT_SEARCHES_STORAGE_KEY, recentSearches);
  }, [recentSearches]);

  useEffect(() => {
    writeJsonStorage(INVESTIGATIONS_PROGRESS_STORAGE_KEY, investigations);
  }, [investigations]);

  useEffect(() => {
    writeJsonStorage(FEATURE_TIPS_SEEN_STORAGE_KEY, featureTipsSeen);
  }, [featureTipsSeen]);

  const watchlistedAddressSet = useMemo(
    () =>
      new Set(
        watchlist
          .map((item) => String(item?.address || "").trim())
          .filter(Boolean),
      ),
    [watchlist],
  );

  const isWatchlisted = useCallback(
    (address) => watchlistedAddressSet.has(String(address || "").trim()),
    [watchlistedAddressSet],
  );

  const toggleWatchlist = useCallback((node, tokenSymbol) => {
    const address = String(node?.id || node?.address || "").trim();
    if (!address) return false;

    let added = false;
    setWatchlist((current) => {
      const exists = current.some((item) => item.address === address);
      if (exists) {
        added = false;
        return current.filter((item) => item.address !== address);
      }
      added = true;
      return [
        {
          address,
          tokenSymbol: String(tokenSymbol || "").trim(),
          addedAt: Date.now(),
          baselineBalance: Number(node?.value) || 0,
          originalLabel: String(
            node?.originalLabel || node?.label || address,
          ).trim(),
        },
        ...current,
      ];
    });
    return added;
  }, []);

  const removeFromWatchlist = useCallback((address) => {
    const target = String(address || "").trim();
    if (!target) return;
    setWatchlist((current) => current.filter((item) => item.address !== target));
  }, []);

  const setWalletAlias = useCallback((address, alias) => {
    const target = String(address || "").trim();
    if (!target) return;
    const trimmed = String(alias || "").trim();
    setWalletAliases((current) => {
      const next = { ...current };
      if (!trimmed) {
        delete next[target];
      } else {
        next[target] = trimmed.slice(0, 48);
      }
      return next;
    });
  }, []);

  const addRecentSearch = useCallback((query) => {
    const trimmed = String(query || "").trim();
    if (!trimmed) return;
    setRecentSearches((current) =>
      [trimmed, ...current.filter((item) => item !== trimmed)].slice(
        0,
        MAX_RECENT_SEARCHES,
      ),
    );
  }, []);

  const markInvestigationDone = useCallback((key) => {
    if (
      key !== "inspectWhale" &&
      key !== "exploreNetwork" &&
      key !== "personalizeOrCompare"
    ) {
      return;
    }
    setInvestigations((current) => {
      if (current[key]) return current;
      return { ...current, [key]: true };
    });
  }, []);

  const dismissInvestigations = useCallback(() => {
    setInvestigations((current) => ({ ...current, dismissed: true }));
  }, []);

  const markFeatureTipSeen = useCallback((tipId) => {
    const key = String(tipId || "").trim();
    if (!key) return;
    setFeatureTipsSeen((current) => {
      if (current[key]) return current;
      return { ...current, [key]: true };
    });
  }, []);

  const recordVisitSnapshot = useCallback((tokenSymbol, summary, loading) => {
    const tokenKey = String(tokenSymbol || "").trim();
    if (
      !tokenKey ||
      loading ||
      !summary ||
      Number(summary.visibleWallets || 0) === 0
    ) {
      return;
    }

    const stored = readJsonStorage(LAST_VISIT_SNAPSHOT_STORAGE_KEY, {});
    const safeStored =
      stored && typeof stored === "object" && !Array.isArray(stored)
        ? stored
        : {};
    writeJsonStorage(LAST_VISIT_SNAPSHOT_STORAGE_KEY, {
      ...safeStored,
      [tokenKey]: {
        top10: Number(summary.concentrationTop10 || 0),
        topWalletShare: Number(summary.topWalletShare || 0),
        visibleWallets: Number(summary.visibleWallets || 0),
        visitedAt: Date.now(),
      },
    });
  }, []);

  const getLastVisitDelta = useCallback((tokenSymbol, summary, loading) => {
    const tokenKey = String(tokenSymbol || "").trim();
    const previous = initialLastVisitMapRef.current?.[tokenKey];
    if (!previous || !summary || loading) {
      return null;
    }
    const currentTop10 = Number(summary.concentrationTop10 || 0);
    const previousTop10 = Number(previous.top10 || 0);
    const top10Delta = currentTop10 - previousTop10;
    if (!Number.isFinite(top10Delta) || Math.abs(top10Delta) < 0.05) {
      return null;
    }
    return {
      top10Delta,
      previousVisitedAt: Number(previous.visitedAt || 0),
    };
  }, []);

  return {
    watchlist,
    watchlistedAddressSet,
    isWatchlisted,
    toggleWatchlist,
    removeFromWatchlist,
    walletAliases,
    setWalletAlias,
    recentSearches,
    addRecentSearch,
    investigations,
    markInvestigationDone,
    dismissInvestigations,
    featureTipsSeen,
    markFeatureTipSeen,
    recordVisitSnapshot,
    getLastVisitDelta,
  };
}
