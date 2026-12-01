import { shortenAddress } from "../graph/graphData";
import { formatCompactNumber } from "../lib/format";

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
    ? `Since last visit: Top 10 ${lastVisitDelta.top10Delta >= 0 ? "+" : ""}${lastVisitDelta.top10Delta.toFixed(1)}%`
    : "";

  return (
    <div
      className="map-live-insight-bar"
      role="region"
      aria-label="Live map insight"
    >
      <span className="map-live-insight-badge">Live Signal</span>
      <span className="map-live-insight-text">
        {leadMover && moverAddr ? (
          <>
            Top 10 {tokenSymbol} hold {top10Pct}% · Biggest move:{" "}
            <strong>
              {fmtCompactDelta(moverDelta)} {tokenSymbol}
            </strong>{" "}
            ({moverLabel})
          </>
        ) : (
          <>
            Top 10 {tokenSymbol} wallets control <strong>{top10Pct}%</strong> of
            tracked supply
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
          Inspect
        </button>
      ) : topHolderNode ? (
        <button
          type="button"
          className="map-live-insight-cta"
          onClick={() => onInspectNode?.(topHolderNode)}
        >
          Inspect #1
        </button>
      ) : null}
      <button
        type="button"
        className="map-live-insight-dismiss"
        onClick={onDismiss}
        aria-label="Dismiss live insight"
        title="Dismiss insight"
      >
        ✕
      </button>
    </div>
  );
}
