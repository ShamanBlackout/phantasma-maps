import { useEffect } from "react";
import { fetchTracePaths as fetchTracePathsFromApi } from "../api/mapsApi";
import {
  MAPS_API_BASE_URL,
  MAPS_API_REQUEST_TIMEOUT_MS,
} from "../config/appConfig";

const TRACE_MAX_HOPS = 8;
const TRACE_RESULT_LIMIT = 100;

export function buildTraceResultStatus({ items, totalPaths, truncated }) {
  if (!items.length) {
    return truncated
      ? `The search stopped before finding a transfer path from the source wallet to the destination wallet within ${TRACE_MAX_HOPS} hops. The wallets may only be linked through very busy wallets.`
      : `No transfer path goes from the source wallet to the destination wallet within ${TRACE_MAX_HOPS} hops.`;
  }

  const shortestHops = Math.min(
    ...items.map((item) => Number(item?.hopCount) || 0),
  );
  const found = Math.max(Number(totalPaths) || 0, items.length);
  const foundLabel = `${found.toLocaleString()}${truncated ? "+" : ""}`;
  const shownLabel =
    found > items.length || truncated
      ? ` Showing the top ${items.length.toLocaleString()}, ranked by fewest hops, then largest bottleneck volume.`
      : "";
  return `Found ${foundLabel} path(s) where funds moved from the source wallet to the destination wallet. Shortest path is ${shortestHops} hop(s).${shownLabel}`;
}

export default function useTraceDbPaths({
  isTraceToolOpen,
  selectedTokenSymbol,
  setIsTraceDbPathsLoading,
  setSelectedTraceDbPathKey,
  setTraceDbPaths,
  setTraceStatusMessage,
  traceFromAddress,
  traceSearchNonce,
  traceToAddress,
}) {
  useEffect(() => {
    if (!isTraceToolOpen) {
      setIsTraceDbPathsLoading(false);
      return undefined;
    }

    if (
      !traceFromAddress ||
      !traceToAddress ||
      traceFromAddress === traceToAddress
    ) {
      setTraceDbPaths([]);
      setIsTraceDbPathsLoading(false);
      setSelectedTraceDbPathKey("");
      setTraceStatusMessage(
        traceFromAddress && traceFromAddress === traceToAddress
          ? "Enter two different wallet addresses to trace."
          : "",
      );
      return;
    }

    let isMounted = true;
    setIsTraceDbPathsLoading(true);

    (async () => {
      try {
        const result = await fetchTracePathsFromApi(
          MAPS_API_BASE_URL,
          MAPS_API_REQUEST_TIMEOUT_MS,
          selectedTokenSymbol,
          traceFromAddress,
          traceToAddress,
          {
            maxHops: TRACE_MAX_HOPS,
            limit: TRACE_RESULT_LIMIT,
          },
        );

        if (!isMounted) return;
        const items = Array.isArray(result?.items) ? result.items : [];
        setTraceDbPaths(items);
        setSelectedTraceDbPathKey((current) => {
          if (!current) {
            return "";
          }
          return items.some(
            (item) => (item?.nodePath || []).join("->") === current,
          )
            ? current
            : "";
        });
        setTraceStatusMessage(
          buildTraceResultStatus({
            items,
            totalPaths: result?.totalPaths,
            truncated: result?.truncated === true,
          }),
        );
      } catch (error) {
        if (!isMounted) return;
        setTraceDbPaths([]);
        setSelectedTraceDbPathKey("");
        setTraceStatusMessage(
          error instanceof Error
            ? `Database path search failed: ${error.message}`
            : "Database path search failed.",
        );
      } finally {
        if (isMounted) {
          setIsTraceDbPathsLoading(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [
    isTraceToolOpen,
    selectedTokenSymbol,
    traceSearchNonce,
    traceFromAddress,
    traceToAddress,
    setIsTraceDbPathsLoading,
    setSelectedTraceDbPathKey,
    setTraceDbPaths,
    setTraceStatusMessage,
  ]);
}
