import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { fmtTokenAmount, fmtUsdAmount, formatUtcDateTime } from "../lib/format";
import { useI18n } from "../i18n/I18nContext";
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
  { key: "all", labelKey: "analytics.feedAll" },
  { key: "dex", labelKey: "analytics.feedDex" },
  { key: "exchange", labelKey: "analytics.feedExchanges" },
  { key: "whale", labelKey: "analytics.feedWhale" },
];

const CATEGORY_META = {
  dex_buy: { labelKey: "analytics.catDexBuy", className: "is-dex-buy" },
  dex_sell: { labelKey: "analytics.catDexSell", className: "is-dex-sell" },
  exchange_inflow: { labelKey: "analytics.catExInflow", className: "is-ex-inflow" },
  exchange_outflow: { labelKey: "analytics.catExOutflow", className: "is-ex-outflow" },
  whale_transfer: { labelKey: "analytics.catWhale", className: "is-whale" },
};

function shortenAddress(address, unknownLabel = "Unknown") {
  const clean = String(address || "").trim();
  if (!clean) return unknownLabel;
  if (clean.length <= 12) return clean;
  return `${clean.slice(0, 6)}...${clean.slice(-4)}`;
}

function formatSignedTokens(value, symbol) {
  const numeric = Number(value) || 0;
  const prefix = numeric > 0 ? "+" : numeric < 0 ? "-" : "";
  return `${prefix}${fmtTokenAmount(Math.abs(numeric))} ${symbol}`.trim();
}

function formatHhiTier(tier, t) {
  if (tier === "high") return t("analytics.hhiHigh");
  if (tier === "moderate") return t("analytics.hhiModerate");
  return t("analytics.hhiLow");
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
  const { t } = useI18n();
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
      ? { label: t("analytics.sentimentBullish"), tone: "is-bullish" }
      : exchangeNet > 0
        ? { label: t("analytics.sentimentBearish"), tone: "is-bearish" }
        : { label: t("analytics.sentimentNeutral"), tone: "is-neutral" };

  return (
    <div
      ref={backdropRef}
      className="analytics-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t("analytics.modalAria", { symbol: selectedTokenSymbol })}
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
                {t("analytics.title", { symbol: selectedTokenSymbol })}
              </h2>
              <p className="analytics-modal-subtitle">
                {t("analytics.subtitle")}
              </p>
            </div>
          </div>

          <div className="analytics-modal-controls">
            <div
              className="analytics-tab-bar"
              role="tablist"
              aria-label={t("analytics.sectionsAria")}
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "health"}
                className={`analytics-tab-btn ${activeTab === "health" ? "is-active" : ""}`}
                onClick={() => onTabChange?.("health")}
              >
                {t("analytics.tabHealth")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "flows"}
                className={`analytics-tab-btn ${activeTab === "flows" ? "is-active" : ""}`}
                onClick={() => onTabChange?.("flows")}
              >
                {t("analytics.tabFlows")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "network"}
                className={`analytics-tab-btn ${activeTab === "network" ? "is-active" : ""}`}
                onClick={() => onTabChange?.("network")}
              >
                {t("analytics.tabNetwork")}
              </button>
            </div>

            {activeTab !== "network" ? (
              <div
                className="analytics-timeframe-group"
                role="group"
                aria-label={t("analytics.timeframeAria")}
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
              aria-label={t("analytics.refreshAria")}
              title={t("analytics.refreshAria")}
            >
              {isLoading ? "..." : "↻"}
            </button>
            <button
              type="button"
              className="analytics-icon-btn analytics-close-btn"
              onClick={() => onClose?.()}
              aria-label={t("analytics.closeAria")}
              title={t("analytics.closeTitle")}
            >
              ×
            </button>
          </div>
        </header>

        <div className="analytics-modal-body">
          {errorMessage ? (
            <div className="analytics-error-banner" role="alert">
              <div>
                <strong>{t("analytics.errorPrefix")}</strong>{" "}
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                className="analytics-retry-btn"
                onClick={() => onRetry?.()}
              >
                {t("common.retry")}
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
              aria-label={t("analytics.tabHealth")}
            >
              {healthData ? (
                <div className="analytics-coverage-banner">
                  <div className="analytics-coverage-head">
                    <span className="analytics-coverage-title">
                      {t("analytics.coverageTitle")}
                    </span>
                    <strong className="analytics-coverage-metric" translate="no">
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
                      ? t("analytics.coveragePartial", {
                          amount: fmtTokenAmount(untrackedSupplyVal),
                          symbol: selectedTokenSymbol,
                          pct: (100 - supplyCoveragePct).toFixed(1),
                        })
                      : t("analytics.coverageFull")}
                  </p>
                </div>
              ) : null}

              <div className="analytics-kpi-grid">
                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.nakamotoCoeff")}
                  </span>
                  <strong className="analytics-kpi-value">
                    {!healthData
                      ? "—"
                      : hasNumericNakamoto
                        ? Number(nakamotoValue).toLocaleString()
                        : t("common.na")}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {!healthData ? (
                      t("analytics.nakamotoDefaultMeta")
                    ) : hasNumericNakamoto ? (
                      <>
                        {t("analytics.nakamotoMeta", {
                          pct: Number(
                            healthData.concentration?.top10Share ?? 0,
                          ).toFixed(1),
                        })}
                        {hasPartialCoverage &&
                        nakamotoTrackedVal > 0 &&
                        nakamotoTrackedVal !== Number(nakamotoValue)
                          ? t("analytics.gen3TrackedReach", {
                              count: nakamotoTrackedVal.toLocaleString(),
                            })
                          : ""}
                      </>
                    ) : (
                      <>
                        {t("analytics.nakamotoLowCoverageMeta", {
                          pct: Number(
                            healthData.concentration?.top10Share ?? 0,
                          ).toFixed(1),
                        })}
                        {nakamotoTrackedVal > 0
                          ? t("analytics.gen3TrackedReach", {
                              count: nakamotoTrackedVal.toLocaleString(),
                            })
                          : ""}
                      </>
                    )}
                  </span>
                </div>

                <div
                  className="analytics-kpi-card"
                  title={t("analytics.hhiCardTitle")}
                >
                  <span className="analytics-kpi-label">
                    {t("analytics.hhiIndex")}
                  </span>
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
                        {formatHhiTier(healthData.concentration?.hhiTier, t)}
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
                    {t("analytics.netIssuance", { days: windowDays })}
                  </span>
                  <strong className="analytics-kpi-value" translate="no">
                    {healthData
                      ? formatSignedTokens(
                          healthData.issuance?.netIssuance ?? 0,
                          selectedTokenSymbol,
                        )
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {t("analytics.mintBurnMeta", {
                      mint: healthData
                        ? fmtTokenAmount(
                            Number(healthData.issuance?.totalMinted ?? 0),
                          )
                        : "—",
                      burn: healthData
                        ? fmtTokenAmount(
                            Number(healthData.issuance?.totalBurned ?? 0),
                          )
                        : "—",
                    })}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.annualizedVelocity")}
                  </span>
                  <strong className="analytics-kpi-value">
                    {healthData
                      ? `${Number(healthData.velocity?.annualizedVelocity ?? 0).toFixed(2)}x`
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {t("analytics.turnoverVolMeta", {
                      days: windowDays,
                      turnover: healthData
                        ? Number(
                            healthData.velocity?.periodTurnoverPct ?? 0,
                          ).toFixed(2)
                        : "—",
                      vol: healthData
                        ? fmtTokenAmount(
                            Number(healthData.velocity?.periodVolume ?? 0),
                          )
                        : "—",
                    })}
                  </span>
                </div>
              </div>

              <div className="analytics-panel-grid">
                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>{t("analytics.dailyIssuanceTitle")}</h3>
                      <p>{t("analytics.dailyIssuanceDesc")}</p>
                    </div>
                  </div>
                  <DivergingFlowChart
                    data={healthData?.issuance?.daily || []}
                    positiveKey="mintedAmount"
                    negativeKey="burnedAmount"
                    netKey="netIssuance"
                    positiveLabel={t("analytics.minted")}
                    negativeLabel={t("analytics.burned")}
                    netLabel={t("analytics.netIssuanceLabel")}
                    unit={selectedTokenSymbol}
                    emptyMessage={t("analytics.noMintBurnEvents")}
                  />
                </article>

                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>{t("analytics.velocityTitle")}</h3>
                      <p>{t("analytics.velocityDesc")}</p>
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
                      <h3>{t("analytics.holderBandsTitle")}</h3>
                      <p>{t("analytics.holderBandsDesc")}</p>
                    </div>
                    <span className="analytics-panel-chip">
                      {healthData
                        ? t("analytics.holdersCount", {
                            count: Number(
                              healthData.holderCount ?? 0,
                            ).toLocaleString(),
                          })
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
                      <h3>{t("analytics.dormancyTitle")}</h3>
                      <p>{t("analytics.dormancyDesc")}</p>
                    </div>
                    <span className="analytics-panel-chip">
                      {healthData
                        ? t("analytics.dormant90dMeta", {
                            pct: Number(
                              healthData.dormancy?.dormant90dPlusPct ?? 0,
                            ).toFixed(1),
                          })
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
              aria-label={t("analytics.tabFlows")}
            >
              <div className="analytics-kpi-grid">
                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.dexNetFlow", { days: windowDays })}
                  </span>
                  <strong className="analytics-kpi-value" translate="no">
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
                    {t("analytics.buySellMeta", {
                      buyPct: dexBuyPct,
                      buyVol: fmtTokenAmount(
                        Number(flowsData?.dex?.totalBuyVolume ?? 0),
                      ),
                      sellPct: 100 - dexBuyPct,
                      sellVol: fmtTokenAmount(
                        Number(flowsData?.dex?.totalSellVolume ?? 0),
                      ),
                    })}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.uniqueSwappers")}
                  </span>
                  <strong className="analytics-kpi-value">
                    {flowsData
                      ? Number(flowsData.dex?.uniqueSwappers ?? 0).toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {flowsData
                      ? t("analytics.buysSellsMeta", {
                          buys: Number(flowsData.dex?.totalBuyCount ?? 0),
                          sells: Number(flowsData.dex?.totalSellCount ?? 0),
                        })
                      : "—"}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.exchangeNetFlow", { days: windowDays })}
                  </span>
                  <strong className="analytics-kpi-value" translate="no">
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
                    {t("analytics.whaleAlerts", { days: windowDays })}
                  </span>
                  <strong className="analytics-kpi-value">
                    {flowsData
                      ? (flowsData.whaleTransfers || []).length.toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {t("analytics.whaleThresholdMeta", {
                      pct: flowsData?.whaleThresholdPct ?? 0.05,
                      amount: flowsData
                        ? fmtTokenAmount(
                            Number(flowsData.whaleThresholdAmount ?? 0),
                          )
                        : "—",
                      symbol: selectedTokenSymbol,
                    })}
                  </span>
                </div>
              </div>

              <div className="analytics-panel-grid">
                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>{t("analytics.dexPressureTitle")}</h3>
                      <p>{t("analytics.dexPressureDesc")}</p>
                    </div>
                  </div>
                  <DivergingFlowChart
                    data={flowsData?.dex?.daily || []}
                    positiveKey="buyVolume"
                    negativeKey="sellVolume"
                    netKey="netFlow"
                    positiveLabel={t("analytics.dexBuy")}
                    negativeLabel={t("analytics.dexSell")}
                    netLabel={t("analytics.netDex")}
                    unit={selectedTokenSymbol}
                    extraMetaFormatter={(row) =>
                      t("analytics.swappersCount", {
                        count: Number(row?.uniqueSwappers ?? 0),
                      })
                    }
                    emptyMessage={t("analytics.noDexSwaps")}
                  />
                </article>

                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>{t("analytics.exchangeFlowTitle")}</h3>
                      <p>{t("analytics.exchangeFlowDesc")}</p>
                    </div>
                    <span className="analytics-panel-chip">
                      {flowsData
                        ? t("analytics.labeledEntitiesCount", {
                            count: Number(
                              flowsData.exchange?.trackedEntityCount ?? 0,
                            ),
                          })
                        : "—"}
                    </span>
                  </div>
                  <DivergingFlowChart
                    data={flowsData?.exchange?.daily || []}
                    positiveKey="inflowVolume"
                    negativeKey="outflowVolume"
                    netKey="netFlow"
                    positiveLabel={t("analytics.inflow")}
                    negativeLabel={t("analytics.outflow")}
                    netLabel={t("analytics.netExchange")}
                    unit={selectedTokenSymbol}
                    emptyMessage={t("analytics.noExchangeTransfers")}
                  />
                </article>
              </div>

              {Array.isArray(flowsData?.entities) &&
              flowsData.entities.length > 0 ? (
                <article className="analytics-panel-card analytics-full-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>{t("analytics.trackedEntitiesTitle")}</h3>
                      <p>{t("analytics.trackedEntitiesDesc")}</p>
                    </div>
                  </div>
                  <div className="analytics-table-scroll">
                    <table className="analytics-entities-table">
                      <thead>
                        <tr>
                          <th>{t("analytics.colEntity")}</th>
                          <th>{t("analytics.colType")}</th>
                          <th>{t("analytics.colInflow")}</th>
                          <th>{t("analytics.colOutflow")}</th>
                          <th>{t("analytics.colNetFlow")}</th>
                          <th>{t("analytics.colBalance")}</th>
                          <th>{t("analytics.colActions")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {flowsData.entities.map((entity) => (
                          <tr key={entity.address}>
                            <td>
                              <div className="analytics-entity-name">
                                <strong>{entity.label}</strong>
                                <span translate="no">
                                  {shortenAddress(
                                    entity.address,
                                    t("common.unknown"),
                                  )}
                                </span>
                              </div>
                            </td>
                            <td>
                              <span
                                className={`analytics-category-pill ${entity.category === "dex_pool" ? "is-dex-buy" : "is-ex-inflow"}`}
                              >
                                {entity.category === "dex_pool"
                                  ? t("analytics.typeDexPool")
                                  : t("analytics.typeExchange")}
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
                              translate="no"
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
                                  {t("analytics.locate")}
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
                                  {t("analytics.viewTx")}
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
                    <h3>{t("analytics.whaleFeedTitle")}</h3>
                    <p>{t("analytics.whaleFeedDesc")}</p>
                  </div>
                  <div
                    className="analytics-feed-filters"
                    role="group"
                    aria-label={t("analytics.filterWhaleAria")}
                  >
                    {FEED_FILTERS.map((filter) => (
                      <button
                        key={filter.key}
                        type="button"
                        className={`analytics-feed-filter-btn ${feedFilter === filter.key ? "is-active" : ""}`}
                        aria-pressed={feedFilter === filter.key}
                        onClick={() => setFeedFilter(filter.key)}
                      >
                        {t(filter.labelKey)}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredWhaleTransfers.length === 0 ? (
                  <div className="analytics-chart-empty" role="status">
                    {t("analytics.noWhaleMatches", { days: windowDays })}
                  </div>
                ) : (
                  <div className="analytics-whale-feed">
                    {filteredWhaleTransfers.map((tx) => {
                      const catMeta = CATEGORY_META[tx.category] || {
                        labelKey: "analytics.catTransfer",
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
                                {t(catMeta.labelKey)}
                              </span>
                              <strong className="analytics-whale-amount" translate="no">
                                {fmtTokenAmount(tx.amount)}{" "}
                                {selectedTokenSymbol}
                              </strong>
                              <span className="analytics-whale-share">
                                ({Number(tx.shareOfSupplyPct ?? 0).toFixed(2)}%)
                              </span>
                              {hasPrice ? (
                                <span className="analytics-whale-usd" translate="no">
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
                                translate="no"
                                onClick={() => onLocateAddress?.(tx.fromAddress)}
                                title={t("analytics.locateSenderTitle", {
                                  addr: tx.fromAddress,
                                })}
                              >
                                {tx.fromLabel ||
                                  shortenAddress(
                                    tx.fromAddress,
                                    t("common.unknown"),
                                  )}
                              </button>
                              <span aria-hidden="true">→</span>
                              <button
                                type="button"
                                className="analytics-addr-link"
                                translate="no"
                                onClick={() => onLocateAddress?.(tx.toAddress)}
                                title={t("analytics.locateRecipientTitle", {
                                  addr: tx.toAddress,
                                })}
                              >
                                {tx.toLabel ||
                                  shortenAddress(
                                    tx.toAddress,
                                    t("common.unknown"),
                                  )}
                              </button>
                              <span className="analytics-whale-time" translate="no">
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
                              {t("analytics.locateOnMap")}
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
                              {t("analytics.viewTx")}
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
              aria-label={t("analytics.tabNetwork")}
            >
              <div className="analytics-network-toolbar">
                <span className="analytics-network-scope">
                  {t("analytics.scopePrefix")}
                  {includeContracts
                    ? t("analytics.scopeAll")
                    : t("analytics.scopeUsers")}
                </span>
                <button
                  type="button"
                  className={`analytics-toggle-chip ${includeContracts ? "is-active" : ""}`}
                  aria-pressed={includeContracts}
                  onClick={() => onIncludeContractsChange?.(!includeContracts)}
                >
                  {t("analytics.includeContracts")}
                </button>
              </div>

              <div className="analytics-kpi-grid">
                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.multiTokenHolders")}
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
                      ? t("analytics.multiTokenMeta", {
                          pct: Number(
                            networkData.multiTokenSharePct ?? 0,
                          ).toFixed(1),
                          total: Number(
                            networkData.baseHolderCount ?? 0,
                          ).toLocaleString(),
                        })
                      : "—"}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.topTokenOverlap")}
                  </span>
                  <strong className="analytics-kpi-value" translate="no">
                    {networkData?.overlapPairs?.[0]
                      ? networkData.overlapPairs[0].tokenSymbol
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {networkData?.overlapPairs?.[0]
                      ? t("analytics.sharedWalletsMeta", {
                          count: Number(
                            networkData.overlapPairs[0].sharedHolders,
                          ).toLocaleString(),
                          pct: Number(
                            networkData.overlapPairs[0].baseOverlapPct,
                          ).toFixed(1),
                        })
                      : t("analytics.noOverlapData")}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.connectedNodes")}
                  </span>
                  <strong className="analytics-kpi-value">
                    {networkData
                      ? Number(
                          networkData.centrality?.totalConnectedNodes ?? 0,
                        ).toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {t("analytics.connectedNodesMeta")}
                  </span>
                </div>

                <div className="analytics-kpi-card">
                  <span className="analytics-kpi-label">
                    {t("analytics.roleTransitions")}
                  </span>
                  <strong className="analytics-kpi-value">
                    {networkData
                      ? (networkData.labelTransitions || []).length.toLocaleString()
                      : "—"}
                  </strong>
                  <span className="analytics-kpi-meta">
                    {t("analytics.roleTransitionsMeta", {
                      symbol: selectedTokenSymbol,
                    })}
                  </span>
                </div>
              </div>

              <div className="analytics-panel-grid">
                <article className="analytics-panel-card">
                  <div className="analytics-panel-head">
                    <div>
                      <h3>{t("analytics.crossTokenOverlapTitle")}</h3>
                      <p>
                        {t("analytics.crossTokenOverlapDesc", {
                          symbol: selectedTokenSymbol,
                        })}
                      </p>
                    </div>
                  </div>
                  {!networkData?.overlapPairs?.length ? (
                    <div className="analytics-chart-empty" role="status">
                      {t("analytics.noOverlapFound")}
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
                                <strong translate="no">{pair.tokenSymbol}</strong>
                                <span className="analytics-overlap-jaccard">
                                  {t("analytics.jaccard", {
                                    pct: Number(pair.jaccardPct ?? 0).toFixed(1),
                                  })}
                                </span>
                              </span>
                              <span className="analytics-overlap-metrics">
                                <span>
                                  {t("analytics.sharedShort", {
                                    count: Number(
                                      pair.sharedHolders ?? 0,
                                    ).toLocaleString(),
                                    pct: pct.toFixed(1),
                                  })}
                                </span>
                                <button
                                  type="button"
                                  className="analytics-row-btn"
                                  onClick={() =>
                                    onSwitchToken?.(pair.tokenSymbol)
                                  }
                                  title={t("analytics.switchTokenTitle", {
                                    symbol: pair.tokenSymbol,
                                  })}
                                >
                                  {t("analytics.switchBtn")}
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
                      <h3>{t("analytics.recentTransitionsTitle")}</h3>
                      <p>{t("analytics.recentTransitionsDesc")}</p>
                    </div>
                  </div>
                  {!networkData?.labelTransitions?.length ? (
                    <div className="analytics-chart-empty" role="status">
                      {t("analytics.noTransitionsRecorded", {
                        symbol: selectedTokenSymbol,
                      })}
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
                                {item.previousLabel || t("common.unlabeled")}
                              </span>
                              <span aria-hidden="true">→</span>
                              <span className="analytics-transition-next">
                                {item.newLabel || t("common.unlabeled")}
                              </span>
                            </div>
                            <div className="analytics-transition-meta">
                              <span translate="no">
                                {shortenAddress(
                                  item.address,
                                  t("common.unknown"),
                                )}
                              </span>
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
                            {t("analytics.locate")}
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
                    <h3>{t("analytics.centralityTitle")}</h3>
                    <p>{t("analytics.centralityDesc")}</p>
                  </div>
                </div>
                {!networkData?.centrality?.topNodes?.length ? (
                  <div className="analytics-chart-empty" role="status">
                    {t("analytics.noConnectedNodes", {
                      symbol: selectedTokenSymbol,
                    })}
                  </div>
                ) : (
                  <div className="analytics-table-scroll">
                    <table className="analytics-entities-table">
                      <thead>
                        <tr>
                          <th>{t("analytics.colRank")}</th>
                          <th>{t("analytics.colWalletLabel")}</th>
                          <th>{t("analytics.colCentrality")}</th>
                          <th>{t("analytics.colPartners")}</th>
                          <th>{t("analytics.colFlowVol")}</th>
                          <th>{t("analytics.colTwoHop")}</th>
                          <th>{t("analytics.colActions")}</th>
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
                                <strong translate={!hub.label ? "no" : undefined}>
                                  {hub.label ||
                                    shortenAddress(
                                      hub.address,
                                      t("common.unknown"),
                                    )}
                                </strong>
                                <span translate="no">
                                  {shortenAddress(
                                    hub.address,
                                    t("common.unknown"),
                                  )}
                                </span>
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
                                  {t("analytics.locate")}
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
                                  {t("analytics.viewTx")}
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
                    <h3>{t("analytics.smartMoneyTitle")}</h3>
                    <p>
                      {t("analytics.smartMoneyDesc", {
                        symbol: selectedTokenSymbol,
                      })}
                    </p>
                  </div>
                </div>
                {!networkData?.smartMoneyHolders?.length ? (
                  <div className="analytics-chart-empty" role="status">
                    {t("analytics.noMultiTokenFound")}
                  </div>
                ) : (
                  <div className="analytics-table-scroll">
                    <table className="analytics-entities-table">
                      <thead>
                        <tr>
                          <th>{t("analytics.colWalletLabel")}</th>
                          <th>
                            {t("analytics.colTokenBalance", {
                              symbol: selectedTokenSymbol,
                            })}
                          </th>
                          <th>{t("analytics.colTokens")}</th>
                          <th>{t("analytics.colOtherHoldings")}</th>
                          <th>{t("analytics.colActions")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {networkData.smartMoneyHolders.map((holder) => (
                          <tr key={holder.address}>
                            <td>
                              <div className="analytics-entity-name">
                                <strong translate={!holder.label ? "no" : undefined}>
                                  {holder.label ||
                                    shortenAddress(
                                      holder.address,
                                      t("common.unknown"),
                                    )}
                                </strong>
                                <span translate="no">
                                  {shortenAddress(
                                    holder.address,
                                    t("common.unknown"),
                                  )}
                                </span>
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
                                {t("analytics.tokensBadge", {
                                  count: holder.tokenCount,
                                })}
                              </span>
                            </td>
                            <td>
                              <div className="analytics-portfolio-cell">
                                {(holder.otherTokens || []).map((other) => (
                                  <button
                                    key={other.tokenSymbol}
                                    type="button"
                                    className="analytics-portfolio-chip"
                                    translate="no"
                                    onClick={() =>
                                      onSwitchTokenAndLocateAddress?.(
                                        other.tokenSymbol,
                                        holder.address,
                                      )
                                    }
                                    title={t("selected.switchAndLocate", {
                                      symbol: other.tokenSymbol,
                                      addr: holder.address,
                                      amount: fmtTokenAmount(other.balance),
                                    })}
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
                                  {t("analytics.locate")}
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
                                  {t("analytics.viewTx")}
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
