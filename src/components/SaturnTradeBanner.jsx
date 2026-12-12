import { useState } from "react";
import { formatCompactNumber } from "../lib/format";
import { useI18n } from "../i18n/I18nContext";

const SATURN_DEX_URL = "https://ops.saturnx.cc/trade";

function formatTradeAmount(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) return "0";
  if (value >= 1) return formatCompactNumber(value);
  if (value >= 0.0001) return value.toFixed(4).replace(/\.?0+$/, "");
  return value.toExponential(2);
}

function formatRelativeAge(isoTimestamp, justNowLabel = "just now") {
  const parsedMs = Date.parse(String(isoTimestamp || ""));
  if (!Number.isFinite(parsedMs)) return "";
  const deltaSeconds = Math.max(0, Math.floor((Date.now() - parsedMs) / 1000));
  if (deltaSeconds < 60) return justNowLabel;
  if (deltaSeconds < 3600) return `${Math.floor(deltaSeconds / 60)}m`;
  if (deltaSeconds < 86400) return `${Math.floor(deltaSeconds / 3600)}h`;
  return `${Math.floor(deltaSeconds / 86400)}d`;
}

function resolveTradeHref(txHash, txExplorerBase) {
  const cleanHash = String(txHash || "").trim();
  const cleanBase = String(txExplorerBase || "").trim();
  if (!cleanHash || !cleanBase) return SATURN_DEX_URL;
  return `${cleanBase}${encodeURIComponent(cleanHash)}`;
}

function TradeTickerItems({
  trades,
  txExplorerBase,
  isDuplicate = false,
  justNowLabel = "just now",
}) {
  return (
    <div
      className="saturn-trade-ticker-group"
      aria-hidden={isDuplicate ? "true" : undefined}
    >
      {trades.map((trade, index) => {
        const age = formatRelativeAge(trade.timestamp, justNowLabel);
        const amountInLabel = formatTradeAmount(trade.amountIn);
        const amountOutLabel = formatTradeAmount(trade.amountOut);
        const tokenIn = String(trade.tokenIn || "").toUpperCase();
        const tokenOut = String(trade.tokenOut || "").toUpperCase();
        const valueUsd = Number(trade.valueUsd);
        const hasUsd = Number.isFinite(valueUsd) && valueUsd > 0;
        const href = resolveTradeHref(trade.txHash, txExplorerBase);
        const key = `${isDuplicate ? "dup-" : ""}${trade.id || trade.txHash || index}`;

        return (
          <a
            key={key}
            className="saturn-trade-item"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isDuplicate ? -1 : undefined}
            aria-label={`Swap ${amountInLabel} ${tokenIn} → ${amountOutLabel} ${tokenOut}${age ? ` (${age})` : ""}`}
            title={`Saturn swap ${amountInLabel} ${tokenIn} → ${amountOutLabel} ${tokenOut} (${age || "recent"}) — open transaction`}
          >
            {age ? <span className="saturn-trade-age">{age}</span> : null}
            <span className="saturn-trade-amount">{amountInLabel}</span>
            <span className="saturn-trade-sym">{tokenIn}</span>
            <span className="saturn-trade-arrow" aria-hidden="true">
              →
            </span>
            <span className="saturn-trade-amount">{amountOutLabel}</span>
            <span className="saturn-trade-sym is-out">{tokenOut}</span>
            {hasUsd ? (
              <span className="saturn-trade-usd">
                (${valueUsd < 0.01 ? valueUsd.toFixed(4) : valueUsd.toFixed(2)})
              </span>
            ) : null}
          </a>
        );
      })}
    </div>
  );
}

export default function SaturnTradeBanner({
  trades = [],
  txExplorerBase = "",
  onDismiss,
}) {
  const { t } = useI18n();
  const [isPaused, setIsPaused] = useState(false);

  if (!Array.isArray(trades) || trades.length === 0) {
    return null;
  }

  const durationSeconds = Math.max(22, trades.length * 4);

  return (
    <div
      className="saturn-trade-banner"
      role="region"
      aria-label={t("saturn.regionAria")}
    >
      <a
        className="saturn-trade-banner-brand"
        href={SATURN_DEX_URL}
        target="_blank"
        rel="noopener noreferrer"
        title={t("saturn.openDexTitle")}
        translate="no"
      >
        <span className="saturn-trade-live-dot" aria-hidden="true" />
        <span className="saturn-trade-banner-label">
          {t("saturn.brandLabel")}
        </span>
      </a>

      <div className="saturn-trade-ticker-viewport">
        <div
          className={`saturn-trade-ticker-track ${isPaused ? "is-paused" : ""}`}
          style={{ "--ticker-duration": `${durationSeconds}s` }}
        >
          <TradeTickerItems
            trades={trades}
            txExplorerBase={txExplorerBase}
            justNowLabel={t("saturn.justNow")}
          />
          {trades.length > 1 ? (
            <TradeTickerItems
              trades={trades}
              txExplorerBase={txExplorerBase}
              isDuplicate={true}
              justNowLabel={t("saturn.justNow")}
            />
          ) : null}
        </div>
      </div>

      <div className="saturn-trade-banner-controls">
        <button
          type="button"
          className="saturn-trade-control-btn"
          onClick={() => setIsPaused((paused) => !paused)}
          aria-label={
            isPaused ? t("saturn.resumeAria") : t("saturn.pauseAria")
          }
          aria-pressed={isPaused}
          title={isPaused ? t("saturn.resumeTitle") : t("saturn.pauseTitle")}
        >
          {isPaused ? "▶" : "❚❚"}
        </button>
        <button
          type="button"
          className="saturn-trade-control-btn"
          onClick={() => onDismiss?.()}
          aria-label={t("saturn.hideAria")}
          title={t("saturn.hideTitle")}
        >
          ×
        </button>
      </div>
    </div>
  );
}
