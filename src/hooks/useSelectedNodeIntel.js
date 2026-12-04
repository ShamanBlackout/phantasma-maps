import { useEffect } from "react";
import { fetchWalletIntel } from "../api/mapsApi";
import {
  MAPS_API_BASE_URL,
  MAPS_API_REQUEST_TIMEOUT_MS,
} from "../config/appConfig";

export default function useSelectedNodeIntel({
  selectedNode,
  selectedNodeIntelCacheRef,
  selectedTokenSymbol,
  setIsSelectedNodeIntelLoading,
  setSelectedNodeIntel,
}) {
  useEffect(() => {
    const nodeId = String(selectedNode?.id || "").trim();
    const tokenKey = String(selectedTokenSymbol || "")
      .trim()
      .toUpperCase();

    if (!nodeId || !tokenKey) {
      setSelectedNodeIntel(null);
      setIsSelectedNodeIntelLoading(false);
      return;
    }

    let isMounted = true;
    const cacheKey = `${tokenKey}:${nodeId}`;
    const cached = selectedNodeIntelCacheRef.current.get(cacheKey);
    const cacheTtlMs = 2 * 60 * 1000;

    if (cached && cached.data) {
      setSelectedNodeIntel(cached.data);
      if (Date.now() - Number(cached.fetchedAt || 0) < cacheTtlMs) {
        setIsSelectedNodeIntelLoading(false);
        return () => {
          isMounted = false;
        };
      }
    } else {
      setSelectedNodeIntel(null);
    }

    setIsSelectedNodeIntelLoading(true);

    fetchWalletIntel(
      MAPS_API_BASE_URL,
      MAPS_API_REQUEST_TIMEOUT_MS,
      nodeId,
      tokenKey,
    )
      .then((data) => {
        if (!isMounted) return;
        if (data && typeof data === "object") {
          setSelectedNodeIntel(data);
          selectedNodeIntelCacheRef.current.set(cacheKey, {
            data,
            fetchedAt: Date.now(),
          });
        } else {
          setSelectedNodeIntel(null);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setSelectedNodeIntel(null);
      })
      .finally(() => {
        if (!isMounted) return;
        setIsSelectedNodeIntelLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [
    selectedNode?.id,
    selectedNodeIntelCacheRef,
    selectedTokenSymbol,
    setIsSelectedNodeIntelLoading,
    setSelectedNodeIntel,
  ]);
}
