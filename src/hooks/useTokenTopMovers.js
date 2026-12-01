import { useEffect } from "react";
import { fetchTokenAnalyticsTopMovers } from "../api/mapsApi";
import {
  MAPS_API_BASE_URL,
  MAPS_API_REQUEST_TIMEOUT_MS,
} from "../config/appConfig";
import {
  buildTokenNotFoundStatus,
  formatApiErrorMeta,
  isTokenNotFoundError,
} from "../api/apiErrors";

const PHANTASMA_ADDRESS_PATTERN = /^[PS][a-zA-Z0-9]{20,}$/;

export default function useTokenTopMovers({
  selectedTokenSymbol,
  setIsTokenTopMoversLoading,
  setTokenAnalyticsTopMovers,
  setTokenAnalyticsTopMoversStatus,
}) {
  useEffect(() => {
    let isMounted = true;

    async function loadTokenAnalyticsTopMovers() {
      const tokenKey = String(selectedTokenSymbol || "").trim();
      if (!tokenKey) {
        setTokenAnalyticsTopMoversStatus("");
        setIsTokenTopMoversLoading(false);
        return;
      }

      setIsTokenTopMoversLoading(true);
      setTokenAnalyticsTopMoversStatus(`Loading ${tokenKey} top movers...`);

      try {
        const horizons = ["24h", "7d", "30d"];
        const results = await Promise.all(
          horizons.map((horizon) => {
            const daysMap = { "24h": 1, "7d": 7, "30d": 30 };
            return fetchTokenAnalyticsTopMovers(
              MAPS_API_BASE_URL,
              MAPS_API_REQUEST_TIMEOUT_MS,
              tokenKey,
              daysMap[horizon] || 7,
              10,
              false,
            );
          }),
        );

        if (!isMounted) return;

        const normalizedByHorizon = {};
        horizons.forEach((horizon, horizonIndex) => {
          const result = results[horizonIndex] || { items: [] };
          const normalizedItems = (
            Array.isArray(result.items) ? result.items : []
          )
            .map((item) => {
              const parsedLatestBalance = Number(
                item?.latestBalance ?? item?.latest_balance ?? 0,
              );
              const parsedPreviousBalance = Number(
                item?.baselineBalance ??
                  item?.baseline_balance ??
                  item?.previousBalance ??
                  item?.previous_balance,
              );
              const parsedDeltaBalance = Number(
                item?.deltaBalance ?? item?.delta_balance ?? 0,
              );
              const rawDeltaPct = item?.deltaPct ?? item?.delta_pct;
              const parsedDeltaPct =
                rawDeltaPct === null ||
                rawDeltaPct === undefined ||
                rawDeltaPct === ""
                  ? null
                  : Number(rawDeltaPct);
              const latestBalance = Number.isFinite(parsedLatestBalance)
                ? parsedLatestBalance
                : 0;
              const previousBalance = Number.isFinite(parsedPreviousBalance)
                ? parsedPreviousBalance
                : Math.max(0, latestBalance - parsedDeltaBalance);
              const deltaBalance = Number.isFinite(parsedDeltaBalance)
                ? parsedDeltaBalance
                : 0;
              const deltaPct =
                parsedDeltaPct !== null && Number.isFinite(parsedDeltaPct)
                  ? parsedDeltaPct
                  : null;

              const parsedConfidence = Number(
                item?.labelConfidence ?? item?.label_confidence,
              );
              return {
                address: String(item?.address || "").trim(),
                deltaBalance,
                deltaPct,
                latestBalance,
                previousBalance,
                isNewHolder: previousBalance <= 0 && latestBalance > 0,
                label: String(item?.label || item?.name || "").trim(),
                labelType:
                  String(item?.labelType || item?.label_type || "").trim() ||
                  null,
                labelSource:
                  String(
                    item?.labelSource || item?.label_source || "",
                  ).trim() || null,
                labelConfidence: Number.isFinite(parsedConfidence)
                  ? parsedConfidence
                  : null,
              };
            })
            .filter(
              (item) =>
                PHANTASMA_ADDRESS_PATTERN.test(item.address) &&
                item.deltaBalance !== 0,
            );

          normalizedByHorizon[horizon] = normalizedItems;
        });

        setTokenAnalyticsTopMovers((current) => ({
          ...current,
          [tokenKey]: normalizedByHorizon,
        }));
        setTokenAnalyticsTopMoversStatus("");
      } catch (error) {
        if (!isMounted) return;
        if (isTokenNotFoundError(error)) {
          setTokenAnalyticsTopMoversStatus(
            buildTokenNotFoundStatus(tokenKey, error),
          );
          return;
        }

        setTokenAnalyticsTopMoversStatus(
          `Top movers API unavailable for this token.${formatApiErrorMeta(error)}`,
        );
      } finally {
        if (isMounted) {
          setIsTokenTopMoversLoading(false);
        }
      }
    }

    loadTokenAnalyticsTopMovers();

    return () => {
      isMounted = false;
    };
  }, [
    selectedTokenSymbol,
    setIsTokenTopMoversLoading,
    setTokenAnalyticsTopMovers,
    setTokenAnalyticsTopMoversStatus,
  ]);
}
