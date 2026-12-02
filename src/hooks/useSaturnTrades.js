import { useEffect, useState } from "react";
import { fetchJsonWithTimeout } from "../api/http";
import { createSaturnTradesEndpoint } from "../api/mapsApi";
import { MAPS_API_BASE_URL } from "../config/appConfig";

const SATURN_TRADES_TIMEOUT_MS = 8000;

export default function useSaturnTrades({
  enabled = true,
  limit = 20,
  pollIntervalMs = 60_000,
} = {}) {
  const [trades, setTrades] = useState([]);
  const [source, setSource] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let isMounted = true;
    const controller = new AbortController();

    async function loadTrades() {
      setIsLoading(true);
      try {
        const result = await fetchJsonWithTimeout(
          createSaturnTradesEndpoint(MAPS_API_BASE_URL, { limit }),
          { signal: controller.signal },
          SATURN_TRADES_TIMEOUT_MS,
        );
        if (!isMounted) return;

        if (!result.ok) {
          return;
        }

        const items = Array.isArray(result.payload?.items)
          ? result.payload.items
          : Array.isArray(result.payload?.data?.items)
            ? result.payload.data.items
            : [];
        setTrades(items);
        setSource(
          result.payload?.source || result.payload?.data?.source || null,
        );
      } catch {
        // Silently ignore transient trade feed failures; ticker stays non-blocking.
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadTrades();

    const intervalId =
      Number.isFinite(pollIntervalMs) && pollIntervalMs > 0
        ? window.setInterval(() => {
            void loadTrades();
          }, pollIntervalMs)
        : null;

    return () => {
      isMounted = false;
      controller.abort();
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [enabled, limit, pollIntervalMs]);

  return { trades, source, isLoading };
}
