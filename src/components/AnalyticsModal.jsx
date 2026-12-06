import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { fmtTokenAmount, fmtUsdAmount, formatUtcDateTime } from "../lib/format";
import TokenIcon from "./TokenIcon";
import {
  DistributionBarList,
  DivergingFlowChart,
  VelocityAreaChart,
} from "./AnalyticsCharts";
import "../styles/analytics-modal.css";

const WINDOW_OPTIONS = [
  { days: 7, label: "7d" },
  { days: 30, label: "30d" },
  { days: 90, label: "90d" },
];

const FEED_FILTERS = [
  { key: "all", label: "All" },
  { key: "dex", label: "DEX" },
  { key: "exchange", label: "Exchanges" },
  { key: "whale", label: "Whale Transfers" },
];

const CATEGORY_META = {
  dex_buy: { label: "DEX Buy", className: "is-dex-buy" },
  dex_sell: { label: "DEX Sell", className: "is-dex-sell" },
  exchange_inflow: { label: "Exchange Inflow", className: "is-ex-inflow" },
  exchange_outflow: { label: "Exchange Outflow", className: "is-ex-outflow" },
  whale_transfer: { label: "Whale Transfer", className: "is-whale" },
};

function shortenAddress(address) {
  const clean = String(address || "").trim();
  if (!clean) return "Unknown";
  if (clean.length <= 12) return clean;
  return `${clean.slice(0, 6)}...${clean.slice(-4)}`;
}

function formatSignedTokens(value, symbol) {
  const numeric = Number(value) || 0;
  const prefix = numeric > 0 ? "+" : numeric < 0 ? "-" : "";
  return `${prefix}${fmtTokenAmount(Math.abs(numeric))} ${symbol}`.trim();
}

function formatHhiTier(tier) {
  if (tier === "high") return "High Concentration";
  if (tier === "moderate") return "Moderate";
  return "Low Concentration";
}

function resolvePrimaryFeedTarget(item) {
  if (!item) return { address: "", label: null };
  if (item.category === "dex_buy" || item.category === "exchange_outflow") {
    return { address: item.toAddress, label: item.toLabel };
  }
  return { address: item.fromAddress, label: item.fromLabel };
}

export default function AnalyticsModal({
  isOpen,
  onClose,
  selectedTokenSymbol = "SOUL",
  tokenIconUrl = null,
  hasOnChainIcon = false,
  tokenPrice = null,
  activeTab = "health",
  onTabChange,
  windowDays = 30,
  onWindowDaysChange,
  healthData = null,
  flowsData = null,
  networkData = null,
  includeContracts = false,
  onIncludeContractsChange,
  tokenIconSet = null,
  isLoading = false,
  errorMessage = "",
  onRetry,
  onLocateAddress,
  onOpenAddressTransactions,
  onSwitchToken,
  onSwitchTokenAndLocateAddress,
}) {
  const backdropRef = useRef(null);
  const [feedFilter, setFeedFilter] = useState("all");

  useLayoutEffect(() => {
    if (!isOpen) return undefined;

    const syncBackdropOffset = () => {
      const saturnBannerHeight =
        document.querySelector(".saturn-trade-banner")?.getBoundingClientRect()
          .height || 0;
      const headerHeight =
        document.querySelector(".header")?.getBoundingClientRect().height || 0;
      const shellBarHeight =
        document.querySelector(".app-shell-bar")?.getBoundingClientRect()
          .height || 0;
      const topOffset = Math.max(
        84,
        Math.round(saturnBannerHeight + headerHeight + shellBarHeight),
      );

      if (backdropRef.current) {
        backdropRef.current.style.setProperty(
          "--analytics-modal-top-offset",
          `${topOffset}px`,
        );
      }
    };

    syncBackdropOffset();
    window.addEventListener("resize", syncBackdropOffset);
    return () => {
      window.removeEventListener("resize", syncBackdropOffset);
    };
  }, [isOpen]);

  const filteredWhaleTransfers = useMemo(() => {
    const list = Array.isArray(flowsData?.whaleTransfers)
      ? flowsData.whaleTransfers
      : [];
    if (feedFilter === "all") return list;
    if (feedFilter === "dex") {
      return list.filter(
        (item) => item.category === "dex_buy" || item.category === "dex_sell",
      );
    }
    if (feedFilter === "exchange") {
      return list.filter(
        (item) =>
          item.category === "exchange_inflow" ||
          item.category === "exchange_outflow",
      );
    }
    return list.filter((item) => item.category === "whale_transfer");
  }, [flowsData, feedFilter]);

  if (!isOpen) return null;

  const hasPrice = Number.isFinite(Number(tokenPrice)) && Number(tokenPrice) > 0;
  const trackedSupplyVal = Math.max(
    0,
    Number(healthData?.trackedSupply ?? 0) || 0,
  );
  const currentSupplyVal = Math.max(
    0,
    Number(healthData?.currentSupply ?? 0) || 0,
  );
  const effectiveSupplyVal =
    currentSupplyVal > 0 ? currentSupplyVal : trackedSupplyVal;
  const rawUntracked = healthData?.untrackedSupply;
  const untrackedSupplyVal =
    rawUntracked !== null &&
    rawUntracked !== undefined &&
    Number.isFinite(Number(rawUntracked))
      ? Math.max(0, Number(rawUntracked))
      : Math.max(0, effectiveSupplyVal - trackedSupplyVal);
  const rawCoveragePct = healthData?.supplyCoveragePct;
  const supplyCoveragePct =
    rawCoveragePct !== null &&
    rawCoveragePct !== undefined &&
    Number.isFinite(Number(rawCoveragePct))
      ? Math.min(100, Math.max(0, Number(rawCoveragePct)))
      : effectiveSupplyVal > 0
        ? Math.min(100, Math.max(0, (trackedSupplyVal / effectiveSupplyVal) * 100))
        : 0;
  const hasPartialCoverage =
    Boolean(healthData) && effectiveSupplyVal > 0 && supplyCoveragePct < 99.5;
  const rawNakamoto = healthData?.concentration?.nakamotoCoefficient;
  const hasNumericNakamoto =
    rawNakamoto !== null &&
    rawNakamoto !== undefined &&
    Number.isFinite(Number(rawNakamoto)) &&
    Number(rawNakamoto) > 0;
  const nakamotoValue = hasNumericNakamoto ? Number(rawNakamoto) : null;
  const nakamotoTrackedVal = Number(
    healthData?.concentration?.nakamotoTrackedCoefficient ?? 0,
  );
  const dexTotalVol =
    Number(flowsData?.dex?.totalBuyVolume ?? 0) +
    Number(flowsData?.dex?.totalSellVolume ?? 0);
  const dexBuyPct =
    dexTotalVol > 0
      ? Math.round((Number(flowsData?.dex?.totalBuyVolume ?? 0) / dexTotalVol) * 100)
      : 50;
  const exchangeNet = Number(flowsData?.exchange?.netFlow ?? 0);
  const exchangeSentiment =
    exchangeNet < 0
      ? { label: "Net Outflow (Bullish)", tone: "is-bullish" }
      : exchangeNet > 0
        ? { label: "Net Inflow (Sell Pressure)", tone: "is-bearish" }
        : { label: "Balanced Flows", tone: "is-neutral" };

  return (
    <div
      ref={backdropRef}
      className="analytics-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${selectedTokenSymbol} Analytics`}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div className="analytics-modal-card">
        <header className="analytics-modal-header">
          <div className="analytics-modal-title-group">
            <TokenIcon
              symbol={selectedTokenSymbol}
              iconUrl={tokenIconUrl}
              hasOnChainIcon={hasOnChainIcon}
              size={28}
            />
            <div>
              <h2 className="analytics-modal-title">
                {selectedTokenSymbol} Intelligence
              </h2>
              <p className="analytics-modal-subtitle">
                On-chain token health, Saturn DEX &amp; exchange flows,
                cross-token overlap &amp; hub centrality
              </p>
            </div>
          </div>

          <div className="analytics-modal-controls">
            <div
              className="analytics-tab-bar"
              role="tablist"
              aria-label="Analytics sections"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "health"}
                className={`analytics-tab-btn ${activeTab === "health" ? "is-active" : ""}`}
                onClick={() => onTabChange?.("health")}
              >
                Token Health
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "flows"}
                className={`analytics-tab-btn ${activeTab === "flows" ? "is-active" : ""}`}
                onClick={() => onTabChange?.("flows")}
              >
                Exchange &amp; DEX Flows
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "network"}
                className={`analytics-tab-btn ${activeTab === "network" ? "is-active" : ""}`}
                onClick={() => onTabChange?.("network")}
              >
                Network &amp; Overlap
              </button>
            </div>

            {activeTab !== "network" ? (
              <div
                className="analytics-timeframe-group"
                role="group"
                aria-label="Analytics timeframe"
              >
                {WINDOW_OPTIONS.map((option) => (
                  <button
                    key={option.days}
                    type="button"
                    className={`analytics-timeframe-btn ${Number(windowDays) === option.days ? "is-active" : ""}`}
                    aria-pressed={Number(windowDays) === option.days}
                    onClick={() => onWindowDaysChange?.(option.days)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : null}

            <button
              type="button"
              className="analytics-icon-btn"
              onClick={() => onRetry?.()}
              disabled={isLoading}
              aria-label="Refresh analytics"
              title="Refresh analytics"
            >
              {isLoading ? "..." : "↻"}
            </button>
            <button
              type="button"
              className="analytics-icon-btn analytics-close-btn"
              onClick={() => onClose?.()}
              aria-label="Close analytics modal"
              title="Close (Esc)"
            >
              ×
            </button>
          </div>
        </header>

        <div className="analytics-modal-body">
          {errorMessage ? (
            <div className="analytics-error-banner" role="alert">
              <div>
                <strong>Unable to load live analytics.</strong>{" "}
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                className="analytics-retry-btn"
                onClick={() => onRetry?.()}
              >
                Retry
              </button>
            </div>
          ) : null}

          {isLoading && !healthData && !flowsData && !networkData ? (
            <div className="analytics-loading-grid" aria-busy="true">
              <div className="analytics-skeleton-card" />
              <div className="analytics-skeleton-card" />
              <div className="analytics-skeleton-card" />
              <div className="analytics-skeleton-card" />
            </div>
          ) : null}

          {activeTab === "health" ? (
            <section
              className="analytics-tab-panel"
              role="tabpanel"
              aria-label="Token Health"
            >
              {healthData ? (
                <div className="analytics-coverage-banner">
                  <div className="analytics-coverage-head">
                    <span className="analytics-coverage-title">
                      Gen3 Tracked Supply Coverage
                    </span>
                    <strong className="analytics-coverage-metric">
                      {fmtTokenAmount(trackedSupplyVal)} /{" "}
                      {fmtTokenAmount(effectiveSupplyVal)} {selectedTokenSymbol}{" "}
                      ({supplyCoveragePct.toFixed(1)}%)
                    </strong>
                  </div>
                  <div
                    className="analytics-coverage-bar-track"
                    aria-hidden="true"
                  >
                    <div
                      className="analytics-coverage-bar-fill"
                      style={{ width: `${supplyCoveragePct}%` }}
                    />
                  </div>
                  <p className="analytics-coverage-note">
                    {hasPartialCoverage
                      ? `${fmtTokenAmount(untrackedSupplyVal)} ${selectedTokenSymbol} (${(100 - supplyCoveragePct).toFixed(1)}%) unindexed — Gen3 indexer only captures transfers from Gen3 onward; dormant pre-Gen3 wallets are not included in tracked holders.`
                      : "Full on-chain supply is represented in Gen3 indexed holder balances."}
                  </p>
                </div>
              ) : null}

              <div className="analytics-kpi-grid">
                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">Nakamoto Coeff.</span>
                  <strong className="analytics-kpi-value">
                    {!healthData
                      ? "—"
                      : hasNumericNakamoto
                        ? Number(nakamotoValue).toLocaleString()
                        : "N/A"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {!healthData ? (
                      "Wallets holding ≥50% total supply · Top 10: —"
                    ) : hasNumericNakamoto ? (
                      <>
                        Wallets holding ≥50% total supply · Top 10:{" "}
                        {`${Number(healthData.concentration?.top10Share ?? 0).toFixed(1)}%`}
                        {hasPartialCoverage &&
                        nakamotoTrackedVal > 0 &&
                        nakamotoTrackedVal !== Number(nakamotoValue)
                          ? ` · Gen3 tracked ≥50%: ${nakamotoTrackedVal.toLocaleString()}`
                          : ""}
                      </>
                    ) : (
                      <>
                        Gen3 tracked supply &lt;50% of total · Top 10:{" "}
                        {`${Number(healthData.concentration?.top10Share ?? 0).toFixed(1)}%`}
                        {nakamotoTrackedVal > 0
                          ? ` · Gen3 tracked ≥50%: ${nakamotoTrackedVal.toLocaleString()}`
                          : ""}
                      </>
                    )}
                  </span>
                </div>

                <div
                  className="analytics-kpi-card"
                  title="Herfindahl-Hirschman Index measured against total supply (tracked lower bound when Gen3 coverage < 100%); Gini coefficient is measured across indexed holders."
                >
                  <span className="analytics-kpi-label">HHI Index</span>
                  <strong className="analytics-kpi-value">
                    {healthData
                      ? Number(
                          healthData.concentration?.hhiIndex ?? 0,
                        ).toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {healthData ? (
                      <span
                        className={`analytics-inline-badge is-${healthData.concentration?.hhiTier || "low"}`}
                      >
                        {formatHhiTier(healthData.concentration?.hhiTier)}
                      </span>
                    ) : (
                      "—"
                    )}{" "}
                    · Gini{" "}
                    {healthData
                      ? Number(
                          healthData.concentration?.giniCoefficient ?? 0,
                        ).toFixed(2)
                      : "—"}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    Net Issuance ({windowDays}d)
                  </span>
                  <strong className="analytics-kpi-value">
                    {healthData
                      ? formatSignedTokens(
                          healthData.issuance?.netIssuance ?? 0,
                          selectedTokenSymbol,
                        )
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    Mint:{" "}
                    {healthData
                      ? fmtTokenAmount(
                          Number(healthData.issuance?.totalMinted ?? 0),
                        )
                      : "—"}{" "}
                    · Burn:{" "}
                    {healthData
                      ? fmtTokenAmount(
                          Number(healthData.issuance?.totalBurned ?? 0),
                        )
                      : "—"}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    Annualized Velocity
                  </span>
                  <strong className="analytics-kpi-value">
                    {healthData
                      ? `${Number(healthData.velocity?.annualizedVelocity ?? 0).toFixed(2)}x`
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {windowDays}d turnover:{" "}
                    {healthData
                      ? `${Number(healthData.velocity?.periodTurnoverPct ?? 0).toFixed(2)}%`
                      : "—"}{" "}
                    · Vol:{" "}
                    {healthData
                      ? fmtTokenAmount(
                          Number(healthData.velocity?.periodVolume ?? 0),
                        )
                      : "—"}
                  </span>
                </div>
              </div>

              <div className="analytics-panel-grid">
                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Daily Mint, Burn &amp; Net Issuance</h3>
                      <p>
                        Supply emissions vs. voluntary burns (KCAL gas fees
                        excluded)
                      </p>
                    </div>
                  </div>
                  <DivergingFlowChart
                    data={healthData?.issuance?.daily || []}
                    positiveKey="mintedAmount"
                    negativeKey="burnedAmount"
                    netKey="netIssuance"
                    positiveLabel="Minted"
                    negativeLabel="Burned"
                    netLabel="Net Issuance"
                    unit={selectedTokenSymbol}
                    emptyMessage="No mint or burn events recorded during this window."
                  />
                </article>

                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Token Velocity &amp; Daily Turnover</h3>
                      <p>
                        Daily transfer volume as a percentage of current supply
                      </p>
                    </div>
                  </div>
                  <VelocityAreaChart
                    data={healthData?.velocity?.daily || []}
                    tokenSymbol={selectedTokenSymbol}
                  />
                </article>

                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Holder Size Bands</h3>
                      <p>
                        Address breakdown by total supply tier (% of Gen3 tracked
                        supply)
                      </p>
                    </div>
                    <span className="analytics-panel-chip">
                      {healthData
                        ? `${Number(healthData.holderCount ?? 0).toLocaleString()} holders`
                        : "—"}
                    </span>
                  </div>
                  <DistributionBarList
                    items={healthData?.holderBands || []}
                    tokenSymbol={selectedTokenSymbol}
                    variant="bands"
                  />
                </article>

                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Dormancy / HODL Waves</h3>
                      <p>
                        Gen3 tracked supply share grouped by last on-chain
                        transfer age
                      </p>
                    </div>
                    <span className="analytics-panel-chip">
                      {healthData
                        ? `${Number(healthData.dormancy?.dormant90dPlusPct ?? 0).toFixed(1)}% dormant 90d+`
                        : "—"}
                    </span>
                  </div>
                  <DistributionBarList
                    items={healthData?.dormancy?.bands || []}
                    tokenSymbol={selectedTokenSymbol}
                    variant="dormancy"
                  />
                </article>
              </div>
            </section>
          ) : activeTab === "flows" ? (
            <section
              className="analytics-tab-panel"
              role="tabpanel"
              aria-label="Exchange & DEX Flows"
            >
              <div className="analytics-kpi-grid">
                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    Saturn DEX Net Flow ({windowDays}d)
                  </span>
                  <strong className="analytics-kpi-value">
                    {flowsData
                      ? formatSignedTokens(
                          flowsData.dex?.netFlow ?? 0,
                          selectedTokenSymbol,
                        )
                      : "—"}
                  </strong>
                  <div className="analytics-ratio-bar" aria-hidden="true">
                    <div
                      className="analytics-ratio-buy"
                      style={{ width: `${dexBuyPct}%` }}
                    />
                  </div>
                  <span className="analytics-kpi-meta">
                    Buy {dexBuyPct}% (
                    {fmtTokenAmount(Number(flowsData?.dex?.totalBuyVolume ?? 0))}
                    ) · Sell {100 - dexBuyPct}% (
                    {fmtTokenAmount(
                      Number(flowsData?.dex?.totalSellVolume ?? 0),
                    )}
                    )
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    Unique DEX Swappers
                  </span>
                  <strong className="analytics-kpi-value">
                    {flowsData
                      ? Number(flowsData.dex?.uniqueSwappers ?? 0).toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {flowsData
                      ? `${Number(flowsData.dex?.totalBuyCount ?? 0)} buys · ${Number(flowsData.dex?.totalSellCount ?? 0)} sells`
                      : "—"}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    Exchange Net Flow ({windowDays}d)
                  </span>
                  <strong className="analytics-kpi-value">
                    {flowsData
                      ? formatSignedTokens(
                          exchangeNet,
                          selectedTokenSymbol,
                        )
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    <span
                      className={`analytics-inline-badge ${exchangeSentiment.tone}`}
                    >
                      {exchangeSentiment.label}
                    </span>
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    Whale Alerts ({windowDays}d)
                  </span>
                  <strong className="analytics-kpi-value">
                    {flowsData
                      ? (flowsData.whaleTransfers || []).length.toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    Threshold ≥{" "}
                    {flowsData?.whaleThresholdPct ?? 0.05}% supply (
                    {flowsData
                      ? fmtTokenAmount(
                          Number(flowsData.whaleThresholdAmount ?? 0),
                        )
                      : "—"}{" "}
                    {selectedTokenSymbol})
                  </span>
                </div>
              </div>

              <div className="analytics-panel-grid">
                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Saturn DEX Buy vs. Sell Pressure</h3>
                      <p>
                        Pool outbound buys (+) vs. trader inbound sells (−)
                        across indexed pools
                      </p>
                    </div>
                  </div>
                  <DivergingFlowChart
                    data={flowsData?.dex?.daily || []}
                    positiveKey="buyVolume"
                    negativeKey="sellVolume"
                    netKey="netFlow"
                    positiveLabel="DEX Buy"
                    negativeLabel="DEX Sell"
                    netLabel="Net DEX"
                    unit={selectedTokenSymbol}
                    extraMetaFormatter={(row) =>
                      `${Number(row?.uniqueSwappers ?? 0)} swappers`
                    }
                    emptyMessage="No Saturn DEX swaps observed for this token in this window."
                  />
                </article>

                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Exchange &amp; Treasury Net Flow</h3>
                      <p>
                        Exchange/treasury inflows (+) vs. user withdrawals (−)
                      </p>
                    </div>
                    <span className="analytics-panel-chip">
                      {flowsData
                        ? `${Number(flowsData.exchange?.trackedEntityCount ?? 0)} labeled entities`
                        : "—"}
                    </span>
                  </div>
                  <DivergingFlowChart
                    data={flowsData?.exchange?.daily || []}
                    positiveKey="inflowVolume"
                    negativeKey="outflowVolume"
                    netKey="netFlow"
                    positiveLabel="Inflow"
                    negativeLabel="Outflow"
                    netLabel="Net Exchange"
                    unit={selectedTokenSymbol}
                    emptyMessage="No labeled exchange or treasury transfers detected in this window."
                  />
                </article>
              </div>

              {Array.isArray(flowsData?.entities) &&
              flowsData.entities.length > 0 ? (
                <article className="analytics-panel-card analytics-full-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Tracked Pools, Exchanges &amp; Treasuries</h3>
                      <p>
                        Click Locate to inspect the entity on the map or view
                        transactions
                      </p>
                    </div>
                  </div>
                  <div className="analytics-table-scroll">
                    <table className="analytics-entities-table">
                      <thead>
                        <tr>
                          <th>Entity</th>
                          <th>Type</th>
                          <th>Inflow</th>
                          <th>Outflow</th>
                          <th>Net Flow</th>
                          <th>Balance</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {flowsData.entities.map((entity) => (
                          <tr key={entity.address}>
                            <td>
                              <div className="analytics-entity-name">
                                <strong>{entity.label}</strong>
                                <span>{shortenAddress(entity.address)}</span>
                              </div>
                            </td>
                            <td>
                              <span
                                className={`analytics-category-pill ${entity.category === "dex_pool" ? "is-dex-buy" : "is-ex-inflow"}`}
                              >
                                {entity.category === "dex_pool"
                                  ? "DEX Pool"
                                  : "Exchange"}
                              </span>
                            </td>
                            <td>{fmtTokenAmount(entity.inflowVolume)}</td>
                            <td>{fmtTokenAmount(entity.outflowVolume)}</td>
                            <td
                              className={
                                entity.netFlow > 0
                                  ? "is-pos"
                                  : entity.netFlow < 0
                                    ? "is-neg"
                                    : ""
                              }
                            >
                              {formatSignedTokens(
                                entity.netFlow,
                                selectedTokenSymbol,
                              )}
                            </td>
                            <td>{fmtTokenAmount(entity.currentBalance)}</td>
                            <td>
                              <div className="analytics-row-actions">
                                <button
                                  type="button"
                                  className="analytics-row-btn"
                                  onClick={() =>
                                    onLocateAddress?.(entity.address)
                                  }
                                >
                                  Locate
                                </button>
                                <button
                                  type="button"
                                  className="analytics-row-btn"
                                  onClick={() =>
                                    onOpenAddressTransactions?.(
                                      entity.address,
                                      entity.label,
                                    )
                                  }
                                >
                                  View Tx
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              ) : null}

              <article className="analytics-panel-card analytics-full-card">
                <div className="analytics-panel-head">
                  <div>
                    <h3>Whale Flow &amp; Alert Feed</h3>
                    <p>
                      Large transfers classified by Saturn DEX and labeled
                      exchange counterparties
                    </p>
                  </div>
                  <div
                    className="analytics-feed-filters"
                    role="group"
                    aria-label="Filter whale transfers"
                  >
                    {FEED_FILTERS.map((filter) => (
                      <button
                        key={filter.key}
                        type="button"
                        className={`analytics-feed-filter-btn ${feedFilter === filter.key ? "is-active" : ""}`}
                        aria-pressed={feedFilter === filter.key}
                        onClick={() => setFeedFilter(filter.key)}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredWhaleTransfers.length === 0 ? (
                  <div className="analytics-chart-empty" role="status">
                    No whale or flow alerts match this filter in the{" "}
                    {windowDays}d window.
                  </div>
                ) : (
                  <div className="analytics-whale-feed">
                    {filteredWhaleTransfers.map((tx) => {
                      const catMeta = CATEGORY_META[tx.category] || {
                        label: "Transfer",
                        className: "is-whale",
                      };
                      const primaryTarget = resolvePrimaryFeedTarget(tx);
                      return (
                        <div
                          key={`${tx.txHash}-${tx.eventIndex}`}
                          className="analytics-whale-row"
                        >
                          <div className="analytics-whale-main">
                            <div className="analytics-whale-badges">
                              <span
                                className={`analytics-category-pill ${catMeta.className}`}
                              >
                                {catMeta.label}
                              </span>
                              <strong className="analytics-whale-amount">
                                {fmtTokenAmount(tx.amount)}{" "}
                                {selectedTokenSymbol}
                              </strong>
                              <span className="analytics-whale-share">
                                ({Number(tx.shareOfSupplyPct ?? 0).toFixed(2)}%)
                              </span>
                              {hasPrice ? (
                                <span className="analytics-whale-usd">
                                  {fmtUsdAmount(
                                    Number(tx.amount) * Number(tokenPrice),
                                  )}
                                </span>
                              ) : null}
                            </div>

                            <div className="analytics-whale-route">
                              <button
                                type="button"
                                className="analytics-addr-link"
                                onClick={() => onLocateAddress?.(tx.fromAddress)}
                                title={`Locate sender ${tx.fromAddress} on map`}
                              >
                                {tx.fromLabel || shortenAddress(tx.fromAddress)}
                              </button>
                              <span aria-hidden="true">→</span>
                              <button
                                type="button"
                                className="analytics-addr-link"
                                onClick={() => onLocateAddress?.(tx.toAddress)}
                                title={`Locate recipient ${tx.toAddress} on map`}
                              >
                                {tx.toLabel || shortenAddress(tx.toAddress)}
                              </button>
                              <span className="analytics-whale-time">
                                {formatUtcDateTime(tx.timestamp)}
                              </span>
                            </div>
                          </div>

                          <div className="analytics-row-actions">
                            <button
                              type="button"
                              className="analytics-row-btn"
                              onClick={() =>
                                onLocateAddress?.(primaryTarget.address)
                              }
                            >
                              Locate on Map
                            </button>
                            <button
                              type="button"
                              className="analytics-row-btn"
                              onClick={() =>
                                onOpenAddressTransactions?.(
                                  primaryTarget.address,
                                  primaryTarget.label,
                                )
                              }
                            >
                              View Tx
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            </section>
          ) : (
            <section
              className="analytics-tab-panel"
              role="tabpanel"
              aria-label="Network & Overlap"
            >
              <div className="analytics-network-toolbar">
                <span className="analytics-network-scope">
                  Scope:{" "}
                  {includeContracts
                    ? "All wallets & smart contracts (P + S)"
                    : "User wallets only (P2K)"}
                </span>
                <button
                  type="button"
                  className={`analytics-toggle-chip ${includeContracts ? "is-active" : ""}`}
                  aria-pressed={includeContracts}
                  onClick={() => onIncludeContractsChange?.(!includeContracts)}
                >
                  Include contracts
                </button>
              </div>

              <div className="analytics-kpi-grid">
                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    Multi-Token Holders
                  </span>
                  <strong className="analytics-kpi-value">
                    {networkData
                      ? Number(
                          networkData.multiTokenHolderCount ?? 0,
                        ).toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {networkData
                      ? `${Number(networkData.multiTokenSharePct ?? 0).toFixed(1)}% of ${Number(networkData.baseHolderCount ?? 0).toLocaleString()} holders hold 2+ tokens`
                      : "—"}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    Top Token Overlap
                  </span>
                  <strong className="analytics-kpi-value">
                    {networkData?.overlapPairs?.[0]
                      ? networkData.overlapPairs[0].tokenSymbol
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {networkData?.overlapPairs?.[0]
                      ? `${Number(networkData.overlapPairs[0].sharedHolders).toLocaleString()} shared wallets (${Number(networkData.overlapPairs[0].baseOverlapPct).toFixed(1)}%)`
                      : "No overlap data"}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">Connected Nodes</span>
                  <strong className="analytics-kpi-value">
                    {networkData
                      ? Number(
                          networkData.centrality?.totalConnectedNodes ?? 0,
                        ).toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    Active wallets ranked by PageRank &amp; degree
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">Role Transitions</span>
                  <strong className="analytics-kpi-value">
                    {networkData
                      ? (networkData.labelTransitions || []).length.toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    Recent behavioral label shifts in {selectedTokenSymbol}
                  </span>
                </div>
              </div>

              <div className="analytics-panel-grid">
                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Cross-Token Holder Overlap</h3>
                      <p>
                        Tokens sharing the most active {selectedTokenSymbol}{" "}
                        holders
                      </p>
                    </div>
                  </div>
                  {!networkData?.overlapPairs?.length ? (
                    <div className="analytics-chart-empty" role="status">
                      No cross-token holder overlap found for this scope.
                    </div>
                  ) : (
                    <div className="analytics-overlap-list">
                      {networkData.overlapPairs.map((pair) => {
                        const pct = Math.max(
                          0,
                          Math.min(100, Number(pair.baseOverlapPct ?? 0)),
                        );
                        return (
                          <div
                            key={pair.tokenSymbol}
                            className="analytics-overlap-row"
                          >
                            <div className="analytics-overlap-head">
                              <span className="analytics-overlap-token">
                                <TokenIcon
                                  symbol={pair.tokenSymbol}
                                  hasOnChainIcon={Boolean(
                                    tokenIconSet?.has(pair.tokenSymbol),
                                  )}
                                  size={16}
                                />
                                <strong>{pair.tokenSymbol}</strong>
                                <span className="analytics-overlap-jaccard">
                                  Jaccard {Number(pair.jaccardPct ?? 0).toFixed(1)}%
                                </span>
                              </span>
                              <span className="analytics-overlap-metrics">
                                <span>
                                  {Number(
                                    pair.sharedHolders ?? 0,
                                  ).toLocaleString()}
                                  w ({pct.toFixed(1)}%)
                                </span>
                                <button
                                  type="button"
                                  className="analytics-row-btn"
                                  onClick={() =>
                                    onSwitchToken?.(pair.tokenSymbol)
                                  }
                                  title={`Switch map to ${pair.tokenSymbol}`}
                                >
                                  Switch
                                </button>
                              </span>
                            </div>
                            <div className="analytics-distribution-track">
                              <div
                                className="analytics-distribution-fill"
                                style={{ width: `${Math.max(3, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>

                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>Recent Label Transitions</h3>
                      <p>
                        Behavioral role shifts across recent classifier runs
                      </p>
                    </div>
                  </div>
                  {!networkData?.labelTransitions?.length ? (
                    <div className="analytics-chart-empty" role="status">
                      No role transitions recorded for {selectedTokenSymbol}.
                    </div>
                  ) : (
                    <div className="analytics-transition-list">
                      {networkData.labelTransitions.map((item) => (
                        <div
                          key={item.id}
                          className="analytics-transition-row"
                        >
                          <div className="analytics-transition-main">
                            <div className="analytics-transition-badges">
                              <span className="analytics-transition-prev">
                                {item.previousLabel || "Unlabeled"}
                              </span>
                              <span aria-hidden="true">→</span>
                              <span className="analytics-transition-next">
                                {item.newLabel || "Unlabeled"}
                              </span>
                            </div>
                            <div className="analytics-transition-meta">
                              <span>{shortenAddress(item.address)}</span>
                              <span>·</span>
                              <span>
                                {String(item.changedAt || "").slice(0, 10)}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="analytics-row-btn"
                            onClick={() => onLocateAddress?.(item.address)}
                          >
                            Locate
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              </div>

              <article className="analytics-panel-card analytics-full-card">
                <div className="analytics-panel-head">
                  <div>
                    <h3>Network Centrality &amp; Key Hubs</h3>
                    <p>
                      Composite score combining partner degree, transfer volume,
                      and 2-hop PageRank importance
                    </p>
                  </div>
                </div>
                {!networkData?.centrality?.topNodes?.length ? (
                  <div className="analytics-chart-empty" role="status">
                    No connected graph nodes available yet for{" "}
                    {selectedTokenSymbol}.
                  </div>
                ) : (
                  <div className="analytics-table-scroll">
                    <table className="analytics-entities-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Wallet / Label</th>
                          <th>Centrality</th>
                          <th>Partners</th>
                          <th>Flow Volume</th>
                          <th>2-Hop Reach</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {networkData.centrality.topNodes.map((hub) => (
                          <tr key={hub.address}>
                            <td>
                              <strong>#{hub.rank}</strong>
                            </td>
                            <td>
                              <div className="analytics-entity-name">
                                <strong>
                                  {hub.label || shortenAddress(hub.address)}
                                </strong>
                                <span>{shortenAddress(hub.address)}</span>
                              </div>
                            </td>
                            <td>
                              <div className="analytics-centrality-cell">
                                <strong>
                                  {Number(hub.centralityScore ?? 0).toFixed(1)}
                                </strong>
                                <div className="analytics-centrality-track">
                                  <div
                                    className="analytics-centrality-fill"
                                    style={{
                                      width: `${Math.max(4, Math.min(100, Number(hub.centralityScore ?? 0)))}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td>
                              {Number(hub.degree ?? 0).toLocaleString()}
                            </td>
                            <td>{fmtTokenAmount(hub.totalVolume)}</td>
                            <td>
                              {Number(hub.twoHopReach ?? 0).toLocaleString()}
                            </td>
                            <td>
                              <div className="analytics-row-actions">
                                <button
                                  type="button"
                                  className="analytics-row-btn"
                                  onClick={() => onLocateAddress?.(hub.address)}
                                >
                                  Locate
                                </button>
                                <button
                                  type="button"
                                  className="analytics-row-btn"
                                  onClick={() =>
                                    onOpenAddressTransactions?.(
                                      hub.address,
                                      hub.label,
                                    )
                                  }
                                >
                                  View Tx
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>

              <article className="analytics-panel-card analytics-full-card">
                <div className="analytics-panel-head">
                  <div>
                    <h3>Multi-Token Whales (&quot;Smart Money&quot;)</h3>
                    <p>
                      Top diversified {selectedTokenSymbol} holders — click any
                      held token chip to jump straight to that wallet on its
                      map
                    </p>
                  </div>
                </div>
                {!networkData?.smartMoneyHolders?.length ? (
                  <div className="analytics-chart-empty" role="status">
                    No multi-token holders found in this scope.
                  </div>
                ) : (
                  <div className="analytics-table-scroll">
                    <table className="analytics-entities-table">
                      <thead>
                        <tr>
                          <th>Wallet / Label</th>
                          <th>{selectedTokenSymbol} Balance</th>
                          <th>Tokens</th>
                          <th>Other Holdings</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {networkData.smartMoneyHolders.map((holder) => (
                          <tr key={holder.address}>
                            <td>
                              <div className="analytics-entity-name">
                                <strong>
                                  {holder.label ||
                                    shortenAddress(holder.address)}
                                </strong>
                                <span>{shortenAddress(holder.address)}</span>
                              </div>
                            </td>
                            <td>
                              {fmtTokenAmount(holder.baseBalance)}{" "}
                              <span className="analytics-whale-share">
                                ({Number(holder.baseSharePct ?? 0).toFixed(2)}%)
                              </span>
                            </td>
                            <td>
                              <span className="analytics-panel-chip">
                                {holder.tokenCount} tokens
                              </span>
                            </td>
                            <td>
                              <div className="analytics-portfolio-cell">
                                {(holder.otherTokens || []).map((other) => (
                                  <button
                                    key={other.tokenSymbol}
                                    type="button"
                                    className="analytics-portfolio-chip"
                                    onClick={() =>
                                      onSwitchTokenAndLocateAddress?.(
                                        other.tokenSymbol,
                                        holder.address,
                                      )
                                    }
                                    title={`Switch to ${other.tokenSymbol} and locate ${holder.address} (${fmtTokenAmount(other.balance)} ${other.tokenSymbol})`}
                                  >
                                    {other.tokenSymbol} ·{" "}
                                    {fmtTokenAmount(other.balance)}
                                  </button>
                                ))}
                              </div>
                            </td>
                            <td>
                              <div className="analytics-row-actions">
                                <button
                                  type="button"
                                  className="analytics-row-btn"
                                  onClick={() =>
                                    onLocateAddress?.(holder.address)
                                  }
                                >
                                  Locate
                                </button>
                                <button
                                  type="button"
                                  className="analytics-row-btn"
                                  onClick={() =>
                                    onOpenAddressTransactions?.(
                                      holder.address,
                                      holder.label,
                                    )
                                  }
                                >
                                  View Tx
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
