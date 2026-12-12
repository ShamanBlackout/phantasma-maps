import { shortenAddress } from "../graph/graphData";
import { formatCompactNumber } from "../lib/format";
import { useI18n } from "../i18n/I18nContext";

function fmtCompactDelta(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const sign = num > 0 ? "+" : num < 0 ? "-" : "";
  if (abs >= 1) return `${sign}${formatCompactNumber(abs)}`;
  return `${sign}${abs.toFixed(3)}`;
}

/**
 * Displays a compact, dismissible curiosity-gap insight strip over the map
 * highlighting either the biggest recent mover or top-10 concentration,
 * plus an optional "Since your last visit" delta pill.
 */
export default function LiveInsightBar({
  tokenSymbol,
  executiveSummary,
  topMovers,
  topHolderNode,
  lastVisitDelta,
  onInspectAddress,
  onInspectNode,
  onDismiss,
}) {
  const { t } = useI18n();
  const leadMover =
    Array.isArray(topMovers) && topMovers.length
      ? topMovers.find((m) => String(m?.address || "").trim())
      : null;

  const hasVisibleWallets = Number(executiveSummary?.visibleWallets || 0) > 0;
  if (!hasVisibleWallets && !leadMover) {
    return null;
  }

  const top10Pct = Number(executiveSummary?.concentrationTop10 || 0).toFixed(1);
  const moverAddr = String(leadMover?.address || "").trim();
  const moverLabel =
    String(leadMover?.label || "").trim() || shortenAddress(moverAddr);
  const moverDelta = Number(leadMover?.deltaBalance || 0);

  const deltaText = lastVisitDelta
    ? t("insight.sinceLastVisit", {
        delta: `${lastVisitDelta.top10Delta >= 0 ? "+" : ""}${lastVisitDelta.top10Delta.toFixed(1)}`,
      })
    : "";

  return (
    <div
      className="map-live-insight-bar"
      role="region"
      aria-label={t("insight.regionAria")}
    >
      <span className="map-live-insight-badge">{t("insight.badge")}</span>
      <span className="map-live-insight-text">
        {leadMover && moverAddr ? (
          <>
            {t("insight.biggestMove", {
              symbol: tokenSymbol,
              pct: top10Pct,
            })}{" "}
            <strong translate="no">
              {fmtCompactDelta(moverDelta)} {tokenSymbol}
            </strong>{" "}
            (<span translate="no">{moverLabel}</span>)
          </>
        ) : (
          <>
            {t("insight.top10Control", {
              symbol: tokenSymbol,
              pct: top10Pct,
            })}
          </>
        )}
      </span>
      {deltaText ? (
        <span className="map-live-insight-delta">{deltaText}</span>
      ) : null}
      {leadMover && moverAddr ? (
        <button
          type="button"
          className="map-live-insight-cta"
          onClick={() => onInspectAddress?.(moverAddr)}
        >
          {t("insight.inspect")}
        </button>
      ) : topHolderNode ? (
        <button
          type="button"
          className="map-live-insight-cta"
          onClick={() => onInspectNode?.(topHolderNode)}
        >
          {t("insight.inspectTop")}
        </button>
      ) : null}
      <button
        type="button"
        className="map-live-insight-dismiss"
        onClick={onDismiss}
        aria-label={t("insight.dismissAria")}
        title={t("insight.dismissTitle")}
      >
        ✕
      </button>
    </div>
  );
}
