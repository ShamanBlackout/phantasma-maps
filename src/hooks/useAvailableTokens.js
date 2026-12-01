import { useEffect } from "react";
import { fetchJsonWithTimeout } from "../api/http";
import { createTokensEndpoint as buildTokensEndpoint } from "../api/mapsApi";
import {
  MAPS_API_BASE_URL,
  MAPS_API_REQUEST_TIMEOUT_MS,
} from "../config/appConfig";
import { buildApiErrorRecord, formatApiErrorMeta } from "../api/apiErrors";

export default function useAvailableTokens({
  selectedTokenSymbol,
  setApiTokenSymbols,
  setAvailableTokenIconSymbols,
  setAvailableSaturnTokenSymbols,
  setLastApiError,
  setSelectedTokenSymbol,
  setTokenSelectorStatus,
}) {
  useEffect(() => {
    let isMounted = true;

    async function fetchAvailableTokens() {
      const result = await fetchJsonWithTimeout(
        buildTokensEndpoint(MAPS_API_BASE_URL),
        {},
        MAPS_API_REQUEST_TIMEOUT_MS,
      );

      if (!isMounted) return;

      if (!result.ok) {
        setLastApiError(
          buildApiErrorRecord(
            result,
            "token-list",
            "API token list request failed",
          ),
        );
        setTokenSelectorStatus(
          result.status === 0
            ? `API token list unavailable${formatApiErrorMeta(result)}`
            : `API token list request failed (${result.status})${formatApiErrorMeta(result)}`,
        );
        setApiTokenSymbols([]);
        setAvailableTokenIconSymbols?.([]);
        setAvailableSaturnTokenSymbols?.([]);
        return;
      }

      const apiItems = Array.isArray(result.payload?.items)
        ? result.payload.items
        : [];
      const iconItems = Array.isArray(result.payload?.iconTokens)
        ? [
            ...new Set(
              result.payload.iconTokens
                .map((token) =>
                  String(token || "")
                    .trim()
                    .toUpperCase(),
                )
                .filter(Boolean),
            ),
          ]
        : [];
      const saturnItems = Array.isArray(result.payload?.saturnTokens)
        ? [
            ...new Set(
              result.payload.saturnTokens
                .map((token) =>
                  String(token || "")
                    .trim()
                    .toUpperCase(),
                )
                .filter(Boolean),
            ),
          ]
        : [];
      const nextTokens = [
        ...new Set(
          apiItems
            .map((token) =>
              String(token || "")
                .trim()
                .toUpperCase(),
            )
            .filter(Boolean),
        ),
      ];

      if (!nextTokens.length) {
        setApiTokenSymbols([]);
        setAvailableTokenIconSymbols?.([]);
        setAvailableSaturnTokenSymbols?.([]);
        setTokenSelectorStatus("No API tokens available");
        return;
      }

      setApiTokenSymbols(nextTokens);
      setAvailableTokenIconSymbols?.(iconItems);
      setAvailableSaturnTokenSymbols?.(saturnItems);

      if (!nextTokens.includes(selectedTokenSymbol)) {
        setSelectedTokenSymbol(nextTokens[0]);
      }

      setTokenSelectorStatus(`Showing ${nextTokens.length} tracked tokens`);
    }

    fetchAvailableTokens().catch((error) => {
      if (!isMounted) return;
      setLastApiError(
        buildApiErrorRecord(error, "token-list", "API token list unavailable"),
      );
      setApiTokenSymbols([]);
      setAvailableTokenIconSymbols?.([]);
      setAvailableSaturnTokenSymbols?.([]);
      setTokenSelectorStatus("API token list unavailable");
    });

    return () => {
      isMounted = false;
    };
  }, [
    selectedTokenSymbol,
    setApiTokenSymbols,
    setAvailableTokenIconSymbols,
    setAvailableSaturnTokenSymbols,
    setLastApiError,
    setSelectedTokenSymbol,
    setTokenSelectorStatus,
  ]);
}
