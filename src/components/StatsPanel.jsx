import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HOLDER_TYPES } from "../data/mockData";
import { getHolderPalette } from "../theme/holderPalettes";
import { resolveWalletIdentity } from "../lib/walletLabels";
import { formatCompactNumber, formatCompactPercent } from "../lib/format";
import { buildSaturnSwapUrl } from "../lib/saturnLinks";
import { SATURN_SWAP_BASE_URL } from "../config/appConfig";
import { MAP_LENS_META, MAP_LENS_MODES } from "../graph/lensOverlays";
import InvestigationsCard from "./InvestigationsCard";
import TokenIcon from "./TokenIcon";

const LEGEND_ORDER = ["minor", "medium", "large", "major", "dominant"];
const FLOW_HORIZON_OPTIONS = ["24h", "7d", "30d"];

function renderLegendGlyph(typeKey, lensMode = "tier") {
  if (lensMode !== "tier") {
    return (
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <rect
          x="2"
          y="2"
          width="8"
          height="8"
          rx="2.5"
          fill="currentColor"
          fillOpacity="0.4"
          stroke="currentColor"
          strokeWidth="1.35"
        />
      </svg>
    );
  }
  if (typeKey === "dominant") {
    return (
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <polygon
          points="6,1 10.33,3.5 10.33,8.5 6,11 1.67,8.5 1.67,3.5"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.35"
        />
      </svg>
    );
  }
  if (typeKey === "major") {
    return (
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <polygon
          points="6,1 11,6 6,11 1,6"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.35"
        />
      </svg>
    );
  }
  if (typeKey === "large") {
    return (
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <polygon
          points="4.1,1.3 7.9,1.3 10.7,4.1 10.7,7.9 7.9,10.7 4.1,10.7 1.3,7.9 1.3,4.1"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.3"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <path
        d="M6 1L7.3 4.7L11 6L7.3 7.3L6 11L4.7 7.3L1 6L4.7 4.7Z"
        fill="currentColor"
        fillOpacity="0.35"
        stroke="currentColor"
        strokeWidth="1.15"
      />
    </svg>
  );
}

function fmt(n) {
  if (!Number.isFinite(n)) return "0";
  if (n > 0 && n < 1) return n.toFixed(8).replace(/\.?0+$/, "");
  if (n === 0) return "0";
  return formatCompactNumber(n);
}

function formatTrendDelta(value, digits = 0, suffix = "") {
  const numeric = Number(value) || 0;
  const prefix = numeric > 0 ? "+" : "";
  return `${prefix}${numeric.toFixed(digits)}${suffix}`;
}

function formatTopMoverDeltaPct(value) {
  return formatCompactPercent(value);
}

function shortenAddress(address) {
  const value = String(address || "").trim();
  if (!value) return "N/A";
  if (value.length <= 10) return value;
  return `${value.slice(0, 4)}...${value.slice(-3)}`;
}

export default function StatsPanel({
  holders,
  summaryHolders,
  topMovers,
  topMoversLoading,
  tokenInfo,
  availableTokens,
  tokenIconSet = null,
  saturnTokenSet = null,
  selectedTokenSymbol,
  onTokenChange,
  tokenSelectorStatus,
  selectedNode,
  onNodeSelect,
  copiedAddress,
  onCopyAddress,
  onOpenTransactions,
  isConnectionsView,
  onClearConnections,
  onShowConnectionsForAddress,
  connectionMinAmount,
  onRefreshConnections,
  isMobileViewport,
  colorTheme,
  mapLensMode = "tier",
  onMapLensChange,
  lensOverlay = null,
  isLensDisabled = false,
  activeLegendFilter,
  onLegendFilterChange,
  isCollapsed,
  onToggleCollapse,
  isLoading,
  executiveSummary,
  mapDataStatus,
  onRetryMapLoad,
  topMoversHorizon = "7d",
  onTopMoversHorizonChange,
  topMoversMode = "net",
  onTopMoversModeChange,
  isTokenMenuOpen: controlledTokenMenuOpen,
  onOpenTokenPicker,
  onCloseTokenPicker,
  watchlist = [],
  onRemoveWatchlist,
  onJumpToWalletAddress,
  investigations,
  onDismissInvestigations,
  onTryInspectWhale,
  onTryTracePath,
  onTryCompare,
  analyticsHealthSummary = null,
  analyticsFlowsSummary = null,
  onOpenAnalyticsTab,
}) {
  const holderPalette = getHolderPalette(colorTheme);
  const allHolders = Array.isArray(summaryHolders) ? summaryHolders : holders;
  const walletsTracked = Number.isFinite(tokenInfo?.globalHolderCount)
    ? Math.max(0, Math.floor(Number(tokenInfo.globalHolderCount)))
    : allHolders.length;
  const totalSupply = Number(tokenInfo.totalSupply) || 0;
  const currentSupply = Number(tokenInfo.currentSupply) || 0;
  const maxSupply = Number(tokenInfo.maxSupply) || 0;
  const hasMetadataMaxSupply = Boolean(tokenInfo.hasMetadataMaxSupply);
  const hasPrice = Number.isFinite(tokenInfo.price);
  const getHolderSharePct = (holder) => {
    const pctFromHolder = Number(holder?.pct);
    if (Number.isFinite(pctFromHolder) && pctFromHolder >= 0) {
      return Math.min(100, Math.max(0, pctFromHolder));
    }

    if (currentSupply > 0) {
      return Math.min(
        100,
        Math.max(0, ((Number(holder?.value) || 0) / currentSupply) * 100),
      );
    }

    return 0;
  };
  function formatCompactUsdPrice(value) {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return "N/A";

    const absoluteValue = Math.abs(numericValue);
    if (absoluteValue >= 1) {
      return `$${numericValue.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    if (absoluteValue >= 0.01) {
      return `$${numericValue.toLocaleString(undefined, {
        minimumFractionDigits: 4,
        maximumFractionDigits: 4,
      })}`;
    }
    if (absoluteValue >= 0.000001) {
      return `$${numericValue.toLocaleString(undefined, {
        minimumFractionDigits: 6,
        maximumFractionDigits: 6,
      })}`;
    }

    return `$${numericValue.toExponential(2)}`;
  }

  const [uncontrolledTokenMenuOpen, setUncontrolledTokenMenuOpen] =
    useState(false);
  const isTokenMenuOpen =
    typeof controlledTokenMenuOpen === "boolean"
      ? controlledTokenMenuOpen
      : uncontrolledTokenMenuOpen;
  const setTokenMenuOpen = useCallback(
    (nextOpen) => {
      if (typeof controlledTokenMenuOpen === "boolean") {
        if (nextOpen) {
          onOpenTokenPicker?.();
        } else {
          onCloseTokenPicker?.();
        }
        return;
      }
      setUncontrolledTokenMenuOpen(Boolean(nextOpen));
    },
    [controlledTokenMenuOpen, onCloseTokenPicker, onOpenTokenPicker],
  );
  const [tokenSearchQuery, setTokenSearchQuery] = useState("");
  const [tokenMenuOffset, setTokenMenuOffset] = useState({ x: 0, y: 0 });
  const tokenSearchInputRef = useRef(null);

  const selectedNodeShare = selectedNode
    ? getHolderSharePct(selectedNode).toFixed(2)
    : "0.00";
  const saturnSwapUrl = buildSaturnSwapUrl(tokenInfo?.name, {
    baseUrl: SATURN_SWAP_BASE_URL,
    listedTokens: saturnTokenSet,
  });

  const sorted = useMemo(() => {
    const byId = new Map();
    holders.forEach((holder) => {
      const holderId = String(holder?.id || "").trim();
      if (!holderId) return;

      const existing = byId.get(holderId);
      if (
        !existing ||
        Number(holder?.value || 0) > Number(existing?.value || 0)
      ) {
        byId.set(holderId, holder);
      }
    });

    return [...byId.values()].sort((a, b) => b.value - a.value);
  }, [holders]);
  const legendSourceHolders = Array.isArray(holders) ? holders : [];
  const legendCounts = legendSourceHolders.reduce((counts, holder) => {
    const key = String(holder?.type || "minor");
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
  const orderedLegendItems =
    Array.isArray(lensOverlay?.buckets) && lensOverlay.buckets.length
      ? lensOverlay.buckets
      : LEGEND_ORDER.map((key) => ({
          key,
          label: HOLDER_TYPES[key]?.label || key,
          color: holderPalette[key] || "#74b9ff",
          count: legendCounts[key] || 0,
        }));
  const activeLensMeta = lensOverlay?.meta || MAP_LENS_META[mapLensMode] || MAP_LENS_META.tier;
  const effectiveLegendLensMode = lensOverlay?.lensMode || mapLensMode || "tier";
  const normalizedTokenSearch = tokenSearchQuery.trim().toLowerCase();
  const filteredTokenSymbols = (availableTokens || []).filter((tokenSymbol) =>
    String(tokenSymbol || "")
      .toLowerCase()
      .includes(normalizedTokenSearch),
  );
  const resolvedTopMovers = useMemo(
    () => (Array.isArray(topMovers) ? topMovers : []),
    [topMovers],
  );
  const maxMoverAbsDelta = useMemo(() => {
    return resolvedTopMovers.reduce(
      (max, mover) => Math.max(max, Math.abs(Number(mover?.deltaBalance) || 0)),
      0,
    );
  }, [resolvedTopMovers]);
  const holderByIdMap = useMemo(() => {
    const map = new Map();
    allHolders.forEach((holder) => {
      if (holder?.id) map.set(holder.id, holder);
    });
    return map;
  }, [allHolders]);
  const hasMinimumConnectionBalance = Number(connectionMinAmount) > 0;

  useEffect(() => {
    if (!isTokenMenuOpen) return undefined;

    function onKeyDown(event) {
      if (event.key === "Escape") {
        setTokenMenuOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTokenMenuOpen, setTokenMenuOpen]);

  const hasMapStatusError = String(mapDataStatus || "")
    .toLowerCase()
    .match(/failed|unavailable|unable/);

  useEffect(() => {
    if (!isTokenMenuOpen) {
      setTokenSearchQuery("");
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      tokenSearchInputRef.current?.focus();
      tokenSearchInputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isTokenMenuOpen]);

  function handleTokenPick(tokenSymbol) {
    onTokenChange?.(tokenSymbol);
    setTokenMenuOpen(false);
  }

  function handleTopMoverClick(address) {
    const moverAddress = String(address || "").trim();
    if (!moverAddress) return;
    onShowConnectionsForAddress?.(moverAddress);
  }

  function handleTokenMenuToggle(event) {
    if (isTokenMenuOpen) {
      setTokenMenuOpen(false);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const triggerCenterX = rect.left + rect.width / 2;
    const triggerCenterY = rect.top + rect.height / 2;
    const viewportCenterX = window.innerWidth / 2;
    const viewportCenterY = window.innerHeight / 2;

    setTokenMenuOffset({
      x: triggerCenterX - viewportCenterX,
      y: triggerCenterY - viewportCenterY,
    });
    setTokenMenuOpen(true);
  }

  return (
    <aside className={`stats-panel ${isCollapsed ? "is-collapsed" : ""}`}>
      <div className="stats-panel-toolbar">
        {!isCollapsed ? (
          <div>
            <div className="stats-panel-title">Insights</div>
            <div className="stats-panel-subtitle">
              Live distribution, legend scope, and wallet context
            </div>
          </div>
        ) : null}
        <button
          type="button"
          className="stats-panel-toggle"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-label={
            isCollapsed ? "Expand stats panel" : "Collapse stats panel"
          }
          title={isCollapsed ? "Expand stats panel" : "Collapse stats panel"}
        >
          <span
            className={`stats-panel-toggle-icon ${isCollapsed ? "is-collapsed" : ""}`}
          >
            ‹
          </span>
        </button>
      </div>

      {!isCollapsed && (
        <div className="stats-panel-content">
          {isLoading ? (
            <>
              <div
                className="stats-card stats-card-skeleton"
                aria-hidden="true"
              >
                <div className="skeleton-line skeleton-line-title" />
                <div className="skeleton-line" />
                <div className="skeleton-line" />
                <div className="skeleton-line" />
              </div>
              <div
                className="stats-card stats-card-skeleton"
                aria-hidden="true"
              >
                <div className="skeleton-line skeleton-line-title" />
                <div className="skeleton-line" />
                <div className="skeleton-line" />
                <div className="skeleton-line" />
              </div>
            </>
          ) : null}

          {/* Token Info */}
          <div
            className="stats-card stats-executive-summary"
            style={{ display: isLoading ? "none" : "block" }}
            title="High-level summary of current graph concentration and visibility"
          >
            <div className="stats-card-head">
              <div>
                <div className="stats-card-kicker">
                  {executiveSummary?.isFocusedPath
                    ? "Focused path snapshot"
                    : "Executive snapshot"}
                </div>
                <div className="stats-card-summary">
                  {executiveSummary?.isFocusedPath
                    ? "Route-level visibility and concentration across the selected path"
                    : "Immediate signal quality and concentration metrics"}
                </div>
              </div>
            </div>
            <div className="stats-token-summary-grid">
              <div
                className="stats-token-summary-card"
                title="Total wallets currently rendered on the map"
              >
                <span>Visible wallets</span>
                <strong>
                  {Number(
                    executiveSummary?.visibleWallets || 0,
                  ).toLocaleString()}
                </strong>
              </div>
              <div
                className="stats-token-summary-card"
                title="Total visible graph links between rendered wallets"
              >
                <span>Visible links</span>
                <strong>
                  {Number(
                    executiveSummary?.visibleConnections || 0,
                  ).toLocaleString()}
                </strong>
              </div>
              <div
                className="stats-token-summary-card"
                title="Largest wallet share of current supply within the visible graph"
              >
                <span>Top wallet share</span>
                <strong>
                  {Number(executiveSummary?.topWalletShare || 0).toFixed(2)}%
                </strong>
              </div>
            </div>
            <div
              className="stats-token-row"
              title="Share of current supply held by the top ten visible wallets"
            >
              <span className="stats-label">Top concentration (Top 10)</span>
              <span className="stats-value stats-value-highlight">
                {Number(executiveSummary?.concentrationTop10 || 0).toFixed(1)}%
              </span>
            </div>
            <div
              className="stats-token-row"
              title={
                executiveSummary?.isFocusedPath
                  ? "Largest wallet currently visible on the selected path"
                  : "Largest wallet currently visible in this graph context"
              }
            >
              <span className="stats-label">
                {executiveSummary?.isFocusedPath
                  ? "Largest path wallet"
                  : "Largest visible wallet"}
              </span>
              <span className="stats-value">
                {executiveSummary?.topWalletLabel || "N/A"}
              </span>
            </div>
          </div>

          <div
            className="stats-card"
            style={{ display: isLoading ? "none" : "block" }}
          >
            <div className="stats-card-head">
              <div>
                <div className="stats-card-kicker">Token intelligence</div>
                <div className="stats-card-summary">
                  Market and supply context for the current graph
                </div>
              </div>
            </div>
            <div className="stats-token-header">
              <div className="stats-token-icon">
                <TokenIcon
                  symbol={tokenInfo.name}
                  iconUrl={tokenInfo.iconUrl}
                  hasOnChainIcon={Boolean(tokenIconSet?.has(tokenInfo.name))}
                  size={34}
                />
              </div>
              <div className="stats-token-meta">
                <div className="stats-token-name">{tokenInfo.name}</div>
                <div className="stats-token-fullname">{tokenInfo.fullName}</div>
                {saturnSwapUrl ? (
                  <a
                    className="stats-token-swap-link"
                    href={saturnSwapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Swap ${tokenInfo.name} on Saturn Operations (opens in a new tab)`}
                    title={`Swap ${tokenInfo.name} on Saturn Operations (external site: ops.saturnx.cc)`}
                  >
                    <span>Swap on Saturn</span>
                    <span
                      className="stats-token-swap-link-arrow"
                      aria-hidden="true"
                    >
                      ↗
                    </span>
                  </a>
                ) : null}
              </div>
            </div>
            <div className="stats-token-summary-grid">
              <div className="stats-token-summary-card">
                <span>Wallets tracked</span>
                <strong>{walletsTracked.toLocaleString()}</strong>
              </div>
              <div className="stats-token-summary-card">
                <span>Supply cap</span>
                <strong
                  title={
                    hasMetadataMaxSupply
                      ? maxSupply > 0
                        ? maxSupply.toLocaleString()
                        : "Uncapped supply"
                      : "Unavailable"
                  }
                >
                  {hasMetadataMaxSupply
                    ? maxSupply > 0
                      ? fmt(maxSupply)
                      : "∞"
                    : "N/A"}
                </strong>
              </div>
              <div className="stats-token-summary-card">
                <span>Market state</span>
                <strong>{hasPrice ? "Live quote" : "No feed"}</strong>
              </div>
            </div>
            <div className="stats-token-select-row">
              <span className="stats-label">Tracked Token</span>
              <button
                type="button"
                className={`map-selected-show-transfers stats-token-picker-trigger ${isTokenMenuOpen ? "is-open" : ""}`}
                onClick={handleTokenMenuToggle}
                aria-haspopup="listbox"
                aria-expanded={isTokenMenuOpen}
                aria-label="Open tracked token list"
              >
                <span className="stats-token-picker-label">Tracked Token</span>
                <span className="stats-token-picker-value">
                  {selectedTokenSymbol ? (
                    <TokenIcon
                      symbol={selectedTokenSymbol}
                      iconUrl={tokenInfo.iconUrl}
                      hasOnChainIcon={Boolean(
                        tokenIconSet?.has(selectedTokenSymbol),
                      )}
                      size={16}
                    />
                  ) : null}
                  <span>{selectedTokenSymbol || "Select Token"}</span>
                </span>
                <span className="stats-token-picker-caret">▾</span>
              </button>
            </div>
            {tokenSelectorStatus ? (
              <div className="stats-token-select-status">
                {tokenSelectorStatus}
              </div>
            ) : null}
            <div className="stats-token-row">
              <span className="stats-label">Chain</span>
              <span className="stats-value">{tokenInfo.chain}</span>
            </div>
            <div className="stats-token-row">
              <span className="stats-label">Current Supply</span>
              <span
                className="stats-value"
                title={totalSupply > 0 ? totalSupply.toLocaleString() : "N/A"}
              >
                {totalSupply > 0 ? fmt(totalSupply) : "N/A"}
              </span>
            </div>
            <div className="stats-token-row">
              <span className="stats-label">Price</span>
              <span className="stats-value">
                {hasPrice ? formatCompactUsdPrice(tokenInfo.price) : "N/A"}
              </span>
            </div>
            {onOpenAnalyticsTab ? (
              <div
                className="stats-analytics-quick-pills"
                role="group"
                aria-label="Token analytics shortcuts"
              >
                <button
                  type="button"
                  className="stats-analytics-pill"
                  onClick={() => onOpenAnalyticsTab("health")}
                  title="Open Token Health analytics (Nakamoto, HHI, Issuance, Dormancy, Velocity)"
                >
                  <span className="stats-analytics-pill-kicker">
                    Token Health
                  </span>
                  <strong className="stats-analytics-pill-val">
                    {analyticsHealthSummary?.concentration
                      ? `Nak ${
                          analyticsHealthSummary.concentration
                            .nakamotoCoefficient !== null &&
                          analyticsHealthSummary.concentration
                            .nakamotoCoefficient !== undefined &&
                          Number.isFinite(
                            Number(
                              analyticsHealthSummary.concentration
                                .nakamotoCoefficient,
                            ),
                          ) &&
                          Number(
                            analyticsHealthSummary.concentration
                              .nakamotoCoefficient,
                          ) > 0
                            ? Number(
                                analyticsHealthSummary.concentration
                                  .nakamotoCoefficient,
                              ).toLocaleString()
                            : "N/A"
                        } · HHI ${Math.round(analyticsHealthSummary.concentration.hhiIndex).toLocaleString()}`
                      : "Inspect →"}
                  </strong>
                </button>
                <button
                  type="button"
                  className="stats-analytics-pill"
                  onClick={() => onOpenAnalyticsTab("flows")}
                  title="Open Exchange & Saturn DEX Flow analytics and Whale Alert Feed"
                >
                  <span className="stats-analytics-pill-kicker">
                    DEX &amp; Flows
                  </span>
                  <strong className="stats-analytics-pill-val">
                    {analyticsFlowsSummary?.dex
                      ? `DEX ${Number(analyticsFlowsSummary.dex.netFlow ?? 0) >= 0 ? "+" : ""}${fmt(Number(analyticsFlowsSummary.dex.netFlow ?? 0))} · ${(analyticsFlowsSummary.whaleTransfers || []).length} alerts`
                      : "Inspect →"}
                  </strong>
                </button>
              </div>
            ) : null}
          </div>

          <div
            className="stats-card stats-analytics-card"
            style={{ display: isLoading ? "none" : "block" }}
            title="Largest holder balance changes over time"
          >
            <div className="stats-card-head">
              <div>
                <div className="stats-card-kicker">Top movers</div>
                <div className="stats-card-summary">
                  Addresses with the biggest balance changes
                </div>
              </div>
            </div>

            {/* Horizon Tabs (24h/7d/30d) */}
            <div className="stats-top-movers-controls">
              <div className="stats-horizon-tabs">
                {["24h", "7d", "30d"].map((horizon) => (
                  <button
                    key={horizon}
                    className={`stats-tab ${topMoversHorizon === horizon ? "is-active" : ""}`}
                    onClick={() => onTopMoversHorizonChange?.(horizon)}
                    title={`View top movers from last ${horizon}`}
                  >
                    {horizon}
                  </button>
                ))}
              </div>

              {/* Mode Filter Buttons (Net/Inflows/Outflows) */}
              <div className="stats-mode-filters">
                <button
                  className={`stats-mode-btn ${topMoversMode === "net" ? "is-active" : ""}`}
                  onClick={() => onTopMoversModeChange?.("net")}
                  title="Show all movements (net change)"
                >
                  Net
                </button>
                <button
                  className={`stats-mode-btn ${topMoversMode === "inflows" ? "is-active" : ""}`}
                  onClick={() => onTopMoversModeChange?.("inflows")}
                  title="Show incoming tokens only"
                >
                  ↓ In
                </button>
                <button
                  className={`stats-mode-btn ${topMoversMode === "outflows" ? "is-active" : ""}`}
                  onClick={() => onTopMoversModeChange?.("outflows")}
                  title="Show outgoing tokens only"
                >
                  ↑ Out
                </button>
              </div>
            </div>

            {topMoversLoading ? (
              <div className="stats-analytics-empty">Loading top movers...</div>
            ) : resolvedTopMovers.length ? (
              <div className="holders-list stats-top-movers-list">
                {resolvedTopMovers.map((mover, index) => {
                  const deltaBalance = Number(mover?.deltaBalance || 0);
                  const deltaPctLabel = formatTopMoverDeltaPct(mover?.deltaPct);
                  const moverAddress = String(mover?.address || "").trim();
                  const identity = resolveWalletIdentity(mover);
                  const previousBalance = Number(mover?.previousBalance || 0);
                  const latestBalance = Number(mover?.latestBalance || 0);
                  const compactDelta = `${
                    deltaBalance > 0 ? "+" : deltaBalance < 0 ? "-" : ""
                  }${fmt(Math.abs(deltaBalance))}`;
                  const subLabel =
                    identity.customAlias ||
                    identity.systemLabel ||
                    identity.roleFull ||
                    "";

                  return (
                    <div
                      key={`${moverAddress}::${index}`}
                      className="holder-row stats-top-mover-row"
                    >
                      <div className="stats-mover-left">
                        <span className="holder-rank">#{index + 1}</span>
                        <div className="stats-addr-col">
                          <span className="holder-addr" title={moverAddress}>
                            {identity.customAlias
                              ? identity.customAlias
                              : shortenAddress(mover?.address)}
                          </span>
                          {(subLabel || identity.roleShort) && (
                            <span
                              className="stats-addr-label"
                              title={identity.roleDescription || subLabel}
                            >
                              {identity.roleShort && subLabel !== identity.roleShort
                                ? `${identity.roleShort} · ${subLabel}`
                                : subLabel || identity.roleShort}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="stats-mover-middle">
                        {/* Mini Sparkline - Proportional bar to show relative magnitude */}
                        <div
                          className="stats-mini-sparkline"
                          title={`Changed from ${fmt(previousBalance)} to ${fmt(latestBalance)}`}
                        >
                          <div
                            className={`sparkline-bar ${deltaBalance > 0 ? "is-positive" : deltaBalance < 0 ? "is-negative" : "is-neutral"}`}
                            style={{
                              width: `${
                                Math.abs(deltaBalance) > 0 && maxMoverAbsDelta > 0
                                  ? Math.max(
                                      12,
                                      Math.min(
                                        100,
                                        Math.round(
                                          (Math.abs(deltaBalance) /
                                            maxMoverAbsDelta) *
                                            100,
                                        ),
                                      ),
                                    )
                                  : 5
                              }%`,
                            }}
                          />
                        </div>

                        {/* Delta Amount & Percentage */}
                        <div
                          className={`stats-delta-stack ${deltaBalance > 0 ? "stats-analytics-delta is-positive" : deltaBalance < 0 ? "stats-analytics-delta is-negative" : "stats-analytics-delta is-neutral"}`}
                          title={`Previous: ${fmt(previousBalance)} · Current: ${fmt(latestBalance)}${
                            Number.isFinite(Number(mover?.deltaPct))
                              ? ` · Exact change: ${Number(mover.deltaPct) > 0 ? "+" : ""}${Number(mover.deltaPct).toFixed(2)}%`
                              : ""
                          }`}
                        >
                          <span className="stats-delta-amount">
                            {compactDelta}
                          </span>
                          {mover.isNewHolder ? (
                            <span className="stats-mover-new-tag">New</span>
                          ) : (
                            <span className="stats-delta-pct">
                              {deltaPctLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="stats-mover-right">
                        {/* Action: Open Connections + Copy Share Link - shown on hover */}
                        <div className="stats-mover-actions">
                          <button
                            className="stats-action-btn stats-action-connections"
                            onClick={() => handleTopMoverClick(moverAddress)}
                            title="Open connections view for this address"
                          >
                            Connect
                          </button>
                          <button
                            className="stats-action-btn stats-action-copy-link"
                            onClick={() => {
                              const url = `${window.location.origin}${window.location.pathname}?token=${selectedTokenSymbol}&view=connections&address=${encodeURIComponent(moverAddress)}&node=${encodeURIComponent(moverAddress)}`;
                              navigator.clipboard.writeText(url);
                              onCopyAddress?.(moverAddress);
                            }}
                            title="Copy shareable link for this mover"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="stats-analytics-empty">
                No top movers available yet for this token.
              </div>
            )}
          </div>

          {isConnectionsView ? (
            <div className="stats-card stats-clear-connections-card">
              <div className="stats-card-head">
                <div>
                  <div className="stats-card-kicker">Connection focus</div>
                  <div className="stats-card-summary">
                    The graph is focused on a selected wallet's network
                  </div>
                </div>
                <span className="stats-card-badge">Focused</span>
              </div>
              {hasMinimumConnectionBalance ? (
                <button
                  type="button"
                  className="stats-connection-cta-button"
                  onClick={() => onRefreshConnections?.()}
                >
                  Reset Minimum Filter
                </button>
              ) : null}
              <button
                type="button"
                className="stats-clear-connections-button"
                onClick={() => onClearConnections?.()}
              >
                Clear Connections
              </button>
            </div>
          ) : null}

          {Array.isArray(watchlist) && watchlist.length > 0 ? (
            <div
              className="stats-card stats-watchlist-card"
              role="region"
              aria-label="My Watchlist"
            >
              <div className="stats-card-head">
                <div>
                  <div className="stats-card-kicker">My watchlist</div>
                  <div className="stats-card-summary">
                    Starred wallets tracked across sessions
                  </div>
                </div>
                <span className="stats-card-badge">{watchlist.length}</span>
              </div>
              <div className="stats-watchlist-list">
                {watchlist.map((entry) => {
                  const liveNode = holderByIdMap.get(entry.address);
                  const displayName =
                    liveNode?.label ||
                    entry.originalLabel ||
                    shortenAddress(entry.address);
                  const currentValue = liveNode ? Number(liveNode.value || 0) : null;
                  const deltaSinceAdded =
                    currentValue !== null &&
                    Number.isFinite(Number(entry.baselineBalance))
                      ? currentValue - Number(entry.baselineBalance)
                      : 0;
                  return (
                    <div key={entry.address} className="stats-watchlist-row">
                      <button
                        type="button"
                        className="stats-watchlist-jump"
                        onClick={() => {
                          if (liveNode) {
                            onNodeSelect?.(liveNode);
                          } else {
                            onJumpToWalletAddress?.(entry.address);
                          }
                        }}
                        title={`Inspect ${entry.address}`}
                      >
                        <span className="stats-watchlist-name">
                          ★ {displayName}
                        </span>
                        <span className="stats-watchlist-meta">
                          {liveNode
                            ? `${fmt(currentValue)} ${tokenInfo.name}${
                                Math.abs(deltaSinceAdded) >= 0.01
                                  ? ` (${formatTrendDelta(deltaSinceAdded, 1)})`
                                  : ""
                              }`
                            : `${shortenAddress(entry.address)} · ${entry.tokenSymbol || tokenInfo.name}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="stats-watchlist-remove"
                        onClick={() => onRemoveWatchlist?.(entry.address)}
                        aria-label={`Remove ${displayName} from watchlist`}
                        title="Remove from watchlist"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <InvestigationsCard
            investigations={investigations}
            onDismiss={onDismissInvestigations}
            onTryInspectWhale={onTryInspectWhale}
            onTryTracePath={onTryTracePath}
            onTryCompare={onTryCompare}
          />

          {hasMapStatusError ? (
            <div className="stats-card stats-recovery-card">
              <div className="stats-card-head">
                <div>
                  <div className="stats-card-kicker">Recovery</div>
                  <div className="stats-card-summary">
                    Data source reported an error. Retry the current graph or
                    switch token context.
                  </div>
                </div>
              </div>
              <div className="stats-clear-connections-text">
                {mapDataStatus}
              </div>
              <div className="selected-node-actions">
                <button
                  type="button"
                  className="map-selected-show-transfers"
                  onClick={() => onRetryMapLoad?.()}
                >
                  Retry Graph Load
                </button>
              </div>
            </div>
          ) : null}

          {/* Legend */}
          <div
            className="stats-card"
            style={{ display: isLoading ? "none" : "block" }}
          >
            <div className="stats-card-head">
              <div>
                <div className="stats-card-kicker">{activeLensMeta.kicker}</div>
                <div className="stats-card-summary">
                  {activeLensMeta.summary}
                </div>
              </div>
              {effectiveLegendLensMode === "flow" && onTopMoversHorizonChange ? (
                <div
                  className="stats-flow-horizon"
                  role="group"
                  aria-label="Flow horizon"
                >
                  {FLOW_HORIZON_OPTIONS.map((horizon) => {
                    const isHorizonActive = topMoversHorizon === horizon;
                    return (
                      <button
                        key={horizon}
                        type="button"
                        className={`stats-flow-horizon-btn ${isHorizonActive ? "is-active" : ""}`}
                        aria-pressed={isHorizonActive}
                        onClick={() => onTopMoversHorizonChange(horizon)}
                      >
                        {horizon}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
            {onMapLensChange ? (
              <div
                className="stats-lens-tabs"
                role="group"
                aria-label="Legend color lens"
              >
                {MAP_LENS_MODES.map((lensKey) => {
                  const lensDef = MAP_LENS_META[lensKey];
                  const isLensActive = mapLensMode === lensKey;
                  return (
                    <button
                      key={lensKey}
                      type="button"
                      className={`stats-lens-tab ${isLensActive ? "is-active" : ""}`}
                      aria-pressed={isLensActive}
                      disabled={isLensDisabled}
                      onClick={() => onMapLensChange(lensKey)}
                      title={
                        isLensDisabled
                          ? "Lens switching is paused while viewing Trace Paths"
                          : lensDef.label
                      }
                    >
                      {lensDef.shortLabel}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <div className="stats-section-title">Legend</div>
            {orderedLegendItems.map(({ key, label, count, color }) => {
              const isActive = activeLegendFilter === key;
              const swatchColor = color || holderPalette[key] || "#74b9ff";
              const toggleTitle = isActive
                ? "Show all wallets"
                : `Spotlight ${label.toLowerCase()} wallets on the wallet map`;

              return (
                <div
                  className={`legend-row ${isActive ? "is-active" : ""}`}
                  key={key}
                >
                  <span
                    className="legend-glyph"
                    style={{ color: swatchColor }}
                  >
                    {renderLegendGlyph(key, effectiveLegendLensMode)}
                  </span>
                  <span className="legend-label">{label}</span>
                  <div className="legend-actions">
                    <button
                      type="button"
                      className={`legend-action ${isActive ? "is-active" : ""}`}
                      onClick={() => onLegendFilterChange?.(key)}
                      disabled={!count}
                      title={toggleTitle}
                      aria-pressed={isActive}
                      aria-label={`${count.toLocaleString()} ${count === 1 ? "wallet" : "wallets"} in ${label.toLowerCase()}`}
                    >
                      {count.toLocaleString()}{" "}
                      {count === 1 ? "wallet" : "wallets"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Node Info */}
          {selectedNode && isMobileViewport && (
            <div className="stats-card stats-card-selected stats-node-detail-card">
              <div className="stats-card-head">
                <div>
                  <div className="stats-card-kicker">Wallet selected</div>
                  <div className="stats-card-summary">
                    Quick actions for the current holder
                  </div>
                </div>
                <span className="stats-card-badge">
                  {HOLDER_TYPES[selectedNode.type]?.label || selectedNode.type}
                </span>
              </div>
              <div className="stats-section-title">Selected</div>
              <div className="stats-node-detail-head">
                <div>
                  <div className="stats-node-detail-title">
                    {selectedNode.label}
                  </div>
                  <div className="stats-node-detail-addr-row">
                    <div className="stats-node-detail-addr">
                      {selectedNode.shortAddr}
                    </div>
                    <button
                      type="button"
                      className="stats-node-detail-action"
                      onClick={() => onCopyAddress?.(selectedNode.id)}
                      aria-label="Copy address"
                      title="Copy address"
                    >
                      {copiedAddress === selectedNode.id ? "Copied" : "Copy"}
                    </button>
                    <a
                      className="stats-node-detail-action"
                      href={`https://explorer.phantasma.info/address/${encodeURIComponent(selectedNode.id)}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label="Open address on Phantasma Explorer"
                      title="Open on Phantasma Explorer"
                    >
                      ↗
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  className="stats-node-detail-close"
                  onClick={() => onNodeSelect(null)}
                  aria-label="Deselect node"
                >
                  ×
                </button>
              </div>
              <div className="stats-token-row">
                <span className="stats-label">Amount</span>
                <span className="stats-value">
                  {fmt(selectedNode.value)} {tokenInfo.name}
                </span>
              </div>
              <div className="stats-token-row">
                <span className="stats-label">Share</span>
                <span className="stats-value stats-value-highlight">
                  {selectedNodeShare}%
                </span>
              </div>
              <div className="stats-token-row">
                <span className="stats-label">Sent Tx</span>
                <span className="stats-value">
                  {(selectedNode.sentTransactions ?? 0).toLocaleString()}
                </span>
              </div>
              <div className="stats-token-row">
                <span className="stats-label">Received Tx</span>
                <span className="stats-value">
                  {(selectedNode.receivedTransactions ?? 0).toLocaleString()}
                </span>
              </div>
              <div className="stats-token-row">
                <span className="stats-label">Type</span>
                <span
                  className="stats-value"
                  style={{
                    color: holderPalette[selectedNode.type] || "#74b9ff",
                  }}
                >
                  {HOLDER_TYPES[selectedNode.type]?.label}
                </span>
              </div>
              <div className="selected-node-actions">
                <button
                  type="button"
                  className="map-selected-show-transfers"
                  onClick={() => onOpenTransactions?.()}
                >
                  Show All Transactions
                </button>
              </div>
            </div>
          )}
          {/* Top Holders List */}
          <div
            className="stats-card stats-card-holders"
            style={{ display: isLoading ? "none" : "block" }}
          >
            <div className="stats-section-title">Top Holders</div>
            <div className="holders-list">
              {sorted.slice(0, 15).map((h, i) => {
                const holderShare = getHolderSharePct(h);
                const identity = resolveWalletIdentity(h);

                return (
                  <div
                    key={h.id}
                    className={`holder-row ${selectedNode?.id === h.id ? "holder-row-active" : ""}`}
                    onClick={() => onNodeSelect(h)}
                    title={h.id}
                  >
                    <span className="holder-rank">#{i + 1}</span>
                    <span
                      className="holder-dot"
                      style={{
                        background:
                          lensOverlay?.nodeBucketMap?.get(h.id)?.color ||
                          holderPalette[h.type] ||
                          "#74b9ff",
                      }}
                    />
                    <span className="holder-identity">
                      <span className="holder-addr">
                        {identity.customAlias || identity.systemLabel || h.shortAddr}
                      </span>
                      {identity.roleShort ? (
                        <span
                          className={`holder-role-tag ${identity.roleTone}`}
                          title={identity.roleDescription || identity.roleFull}
                        >
                          {identity.roleShort}
                        </span>
                      ) : null}
                    </span>
                    <span className="holder-pct">
                      {holderShare.toFixed(2)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {isTokenMenuOpen ? (
        <div
          className="token-picker-backdrop"
          onClick={() => setTokenMenuOpen(false)}
        >
          <div
            className="token-picker-modal"
            onClick={(event) => event.stopPropagation()}
            style={{
              "--token-picker-offset-x": `${tokenMenuOffset.x}px`,
              "--token-picker-offset-y": `${tokenMenuOffset.y}px`,
            }}
          >
            <div className="token-picker-modal-head">
              <div>
                <h3>Select Token</h3>
                <p>Search and switch tracked tokens</p>
              </div>
              <button
                type="button"
                className="token-picker-close"
                onClick={() => setTokenMenuOpen(false)}
                aria-label="Close token picker"
              >
                ×
              </button>
            </div>
            <div className="token-picker-modal-body">
              {Array.isArray(availableTokens) && availableTokens.length > 1 ? (
                <div
                  className="token-picker-quick-row"
                  aria-label="Popular tokens"
                >
                  {availableTokens.slice(0, 5).map((tokenSymbol) => (
                    <button
                      key={`quick-${tokenSymbol}`}
                      type="button"
                      className={`token-picker-quick-chip ${tokenSymbol === selectedTokenSymbol ? "is-active" : ""}`}
                      onClick={() => handleTokenPick(tokenSymbol)}
                    >
                      <TokenIcon
                        symbol={tokenSymbol}
                        hasOnChainIcon={Boolean(tokenIconSet?.has(tokenSymbol))}
                        size={15}
                      />
                      <span>{tokenSymbol}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="stats-token-picker-search-wrap">
                <input
                  ref={tokenSearchInputRef}
                  className="stats-token-picker-search"
                  type="text"
                  value={tokenSearchQuery}
                  onChange={(event) => setTokenSearchQuery(event.target.value)}
                  placeholder="Search all tokens"
                  aria-label="Search tokens"
                />
              </div>
              <div className="stats-token-picker-list" role="listbox">
                {filteredTokenSymbols.length ? (
                  filteredTokenSymbols.map((tokenSymbol) => (
                    <button
                      key={tokenSymbol}
                      type="button"
                      className={`stats-token-picker-item ${tokenSymbol === selectedTokenSymbol ? "is-active" : ""}`}
                      onClick={() => handleTokenPick(tokenSymbol)}
                      role="option"
                      aria-selected={tokenSymbol === selectedTokenSymbol}
                    >
                      <span className="stats-token-picker-item-identity">
                        <TokenIcon
                          symbol={tokenSymbol}
                          hasOnChainIcon={Boolean(
                            tokenIconSet?.has(tokenSymbol),
                          )}
                          size={20}
                        />
                        <span>{tokenSymbol}</span>
                      </span>
                      {tokenSymbol === selectedTokenSymbol ? (
                        <span className="token-picker-item-selected">
                          Selected
                        </span>
                      ) : null}
                    </button>
                  ))
                ) : (
                  <div className="stats-token-picker-empty">
                    No tokens found
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
