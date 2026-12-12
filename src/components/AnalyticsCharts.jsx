import { useMemo, useState } from "react";
import { fmtTokenAmount } from "../lib/format";
import { useI18n } from "../i18n/I18nContext";

function formatShortDateLabel(bucketDate) {
  const clean = String(bucketDate || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const [, month, day] = clean.split("-");
  return `${month}/${day}`;
}

export function DivergingFlowChart({
  data = [],
  positiveKey,
  negativeKey,
  netKey,
  positiveLabel = "Inflow",
  negativeLabel = "Outflow",
  netLabel = "Net",
  unit = "",
  extraMetaFormatter = null,
  emptyMessage = "No flow events recorded in this window.",
}) {
  const { t } = useI18n();
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const metrics = useMemo(() => {
    let maxAbs = 0;
    let hasAnyNonZero = false;
    for (const row of rows) {
      const pos = Math.max(0, Number(row?.[positiveKey] ?? 0));
      const neg = Math.max(0, Number(row?.[negativeKey] ?? 0));
      const netAbs = Math.abs(Number(row?.[netKey] ?? pos - neg));
      if (pos > 0 || neg > 0 || netAbs > 0) hasAnyNonZero = true;
      maxAbs = Math.max(maxAbs, pos, neg, netAbs);
    }
    return {
      maxAbs: maxAbs > 0 ? maxAbs : 1,
      hasAnyNonZero,
    };
  }, [rows, positiveKey, negativeKey, netKey]);

  const width = 560;
  const height = 196;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 18;
  const padBottom = 26;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const midY = padTop + plotHeight / 2;
  const halfHeight = plotHeight / 2 - 4;

  const activeIndex =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < rows.length
      ? hoveredIndex
      : null;
  const activeRow = activeIndex !== null ? rows[activeIndex] : null;

  if (rows.length === 0 || !metrics.hasAnyNonZero) {
    return (
      <div className="analytics-chart-empty" role="status">
        {emptyMessage}
      </div>
    );
  }

  const slotWidth = plotWidth / rows.length;
  const barWidth = Math.max(2, Math.min(18, slotWidth * 0.64));
  const netPoints = rows
    .map((row, idx) => {
      const pos = Math.max(0, Number(row?.[positiveKey] ?? 0));
      const neg = Math.max(0, Number(row?.[negativeKey] ?? 0));
      const netVal = Number(row?.[netKey] ?? pos - neg);
      const cx = padLeft + idx * slotWidth + slotWidth / 2;
      const cy = midY - (netVal / metrics.maxAbs) * halfHeight;
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(" ");

  const firstDate = formatShortDateLabel(rows[0]?.bucketDate);
  const midDate = formatShortDateLabel(
    rows[Math.floor((rows.length - 1) / 2)]?.bucketDate,
  );
  const lastDate = formatShortDateLabel(rows[rows.length - 1]?.bucketDate);

  return (
    <div
      className="analytics-svg-chart-wrap"
      onMouseLeave={() => setHoveredIndex(null)}
    >
      <div className="analytics-chart-readout" aria-live="polite">
        {activeRow ? (
          <>
            <span className="analytics-readout-date">
              {activeRow.bucketDate}
            </span>
            <span className="analytics-readout-pos">
              {positiveLabel}:{" "}
              {fmtTokenAmount(Number(activeRow[positiveKey] ?? 0))}
              {unit ? ` ${unit}` : ""}
            </span>
            <span className="analytics-readout-neg">
              {negativeLabel}:{" "}
              {fmtTokenAmount(Number(activeRow[negativeKey] ?? 0))}
              {unit ? ` ${unit}` : ""}
            </span>
            <span className="analytics-readout-net">
              {netLabel}:{" "}
              {fmtTokenAmount(
                Number(
                  activeRow[netKey] ??
                    Number(activeRow[positiveKey] ?? 0) -
                      Number(activeRow[negativeKey] ?? 0),
                ),
              )}
              {unit ? ` ${unit}` : ""}
            </span>
            {extraMetaFormatter ? (
              <span className="analytics-readout-extra">
                {extraMetaFormatter(activeRow)}
              </span>
            ) : null}
          </>
        ) : (
          <span className="analytics-readout-hint">
            {t("analytics.chartHoverHint", {
              pos: positiveLabel,
              neg: negativeLabel,
            })}
          </span>
        )}
      </div>

      <svg
        className="analytics-svg-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${positiveLabel} vs ${negativeLabel} daily flow chart`}
      >
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={padTop}
          y2={padTop}
          className="analytics-grid-line"
        />
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={midY}
          y2={midY}
          className="analytics-zero-line"
        />
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={height - padBottom}
          y2={height - padBottom}
          className="analytics-grid-line"
        />

        {rows.map((row, idx) => {
          const pos = Math.max(0, Number(row?.[positiveKey] ?? 0));
          const neg = Math.max(0, Number(row?.[negativeKey] ?? 0));
          const posHeight = (pos / metrics.maxAbs) * halfHeight;
          const negHeight = (neg / metrics.maxAbs) * halfHeight;
          const xCenter = padLeft + idx * slotWidth + slotWidth / 2;
          const barX = xCenter - barWidth / 2;
          const isActive = activeIndex === idx;

          return (
            <g
              key={row.bucketDate || idx}
              className={`analytics-bar-col ${isActive ? "is-active" : ""}`}
              tabIndex={0}
              onMouseEnter={() => setHoveredIndex(idx)}
              onFocus={() => setHoveredIndex(idx)}
              onBlur={() => setHoveredIndex(null)}
            >
              <rect
                x={padLeft + idx * slotWidth}
                y={padTop}
                width={Math.max(4, slotWidth)}
                height={plotHeight}
                fill="transparent"
              />
              {isActive ? (
                <line
                  x1={xCenter}
                  x2={xCenter}
                  y1={padTop}
                  y2={height - padBottom}
                  className="analytics-hover-guide"
                />
              ) : null}
              {pos > 0 ? (
                <rect
                  x={barX}
                  y={midY - posHeight}
                  width={barWidth}
                  height={Math.max(1.5, posHeight)}
                  rx={1.5}
                  className="analytics-bar-positive"
                />
              ) : null}
              {neg > 0 ? (
                <rect
                  x={barX}
                  y={midY}
                  width={barWidth}
                  height={Math.max(1.5, negHeight)}
                  rx={1.5}
                  className="analytics-bar-negative"
                />
              ) : null}
            </g>
          );
        })}

        {rows.length > 1 ? (
          <polyline
            fill="none"
            points={netPoints}
            className="analytics-net-polyline"
          />
        ) : null}

        <text x={padLeft + 2} y={12} className="analytics-axis-label">
          +{fmtTokenAmount(metrics.maxAbs)}
        </text>
        <text x={padLeft + 2} y={height - padBottom - 4} className="analytics-axis-label">
          -{fmtTokenAmount(metrics.maxAbs)}
        </text>

        <text x={padLeft} y={height - 6} className="analytics-axis-label">
          {firstDate}
        </text>
        <text
          x={padLeft + plotWidth / 2}
          y={height - 6}
          textAnchor="middle"
          className="analytics-axis-label"
        >
          {midDate}
        </text>
        <text
          x={width - padRight}
          y={height - 6}
          textAnchor="end"
          className="analytics-axis-label"
        >
          {lastDate}
        </text>
      </svg>
    </div>
  );
}

export function VelocityAreaChart({ data = [], tokenSymbol = "" }) {
  const { t } = useI18n();
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const metrics = useMemo(() => {
    let maxVelocity = 0;
    let hasAny = false;
    for (const row of rows) {
      const velocity = Math.max(0, Number(row?.velocityPct ?? 0));
      const volume = Math.max(0, Number(row?.transferVolume ?? 0));
      if (velocity > 0 || volume > 0) hasAny = true;
      maxVelocity = Math.max(maxVelocity, velocity);
    }
    return {
      maxVelocity: maxVelocity > 0 ? maxVelocity : 1,
      hasAny,
    };
  }, [rows]);

  const width = 560;
  const height = 196;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 18;
  const padBottom = 26;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const activeIndex =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < rows.length
      ? hoveredIndex
      : null;
  const activeRow = activeIndex !== null ? rows[activeIndex] : null;

  if (rows.length === 0 || !metrics.hasAny) {
    return (
      <div className="analytics-chart-empty" role="status">
        {t("analytics.chartEmptyVelocity")}
      </div>
    );
  }

  const slotWidth = plotWidth / rows.length;
  const points = rows.map((row, idx) => {
    const x =
      rows.length === 1
        ? padLeft + plotWidth / 2
        : padLeft + idx * slotWidth + slotWidth / 2;
    const velocity = Math.max(0, Number(row?.velocityPct ?? 0));
    const y = padTop + plotHeight - (velocity / metrics.maxVelocity) * (plotHeight - 6);
    return { x, y, velocity, row };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");
  const baselineY = padTop + plotHeight;
  const areaPath =
    points.length > 0
      ? `${linePath} L${points[points.length - 1].x.toFixed(1)},${baselineY} L${points[0].x.toFixed(1)},${baselineY} Z`
      : "";

  const firstDate = formatShortDateLabel(rows[0]?.bucketDate);
  const midDate = formatShortDateLabel(
    rows[Math.floor((rows.length - 1) / 2)]?.bucketDate,
  );
  const lastDate = formatShortDateLabel(rows[rows.length - 1]?.bucketDate);

  return (
    <div
      className="analytics-svg-chart-wrap"
      onMouseLeave={() => setHoveredIndex(null)}
    >
      <div className="analytics-chart-readout" aria-live="polite">
        {activeRow ? (
          <>
            <span className="analytics-readout-date">
              {activeRow.bucketDate}
            </span>
            <span className="analytics-readout-net">
              {t("analytics.chartTurnover", {
                pct: Number(activeRow.velocityPct ?? 0).toFixed(3),
              })}
            </span>
            <span className="analytics-readout-pos" translate="no">
              {t("analytics.chartVol", {
                vol: fmtTokenAmount(Number(activeRow.transferVolume ?? 0)),
              })}{" "}
              {tokenSymbol}
            </span>
            <span className="analytics-readout-extra">
              {Number(activeRow.transactionCount ?? 0).toLocaleString()} txs
            </span>
          </>
        ) : (
          <span className="analytics-readout-hint">
            {t("analytics.chartHoverPointHint")}
          </span>
        )}
      </div>

      <svg
        className="analytics-svg-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Daily token velocity chart"
      >
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={padTop}
          y2={padTop}
          className="analytics-grid-line"
        />
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={padTop + plotHeight / 2}
          y2={padTop + plotHeight / 2}
          className="analytics-grid-line"
        />
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={baselineY}
          y2={baselineY}
          className="analytics-zero-line"
        />

        {areaPath ? <path d={areaPath} className="analytics-velocity-area" /> : null}
        {linePath ? (
          <path d={linePath} fill="none" className="analytics-velocity-line" />
        ) : null}

        {points.map((pt, idx) => {
          const isActive = activeIndex === idx;
          return (
            <g
              key={pt.row?.bucketDate || idx}
              tabIndex={0}
              onMouseEnter={() => setHoveredIndex(idx)}
              onFocus={() => setHoveredIndex(idx)}
              onBlur={() => setHoveredIndex(null)}
            >
              <rect
                x={padLeft + idx * slotWidth}
                y={padTop}
                width={Math.max(4, slotWidth)}
                height={plotHeight}
                fill="transparent"
              />
              {isActive ? (
                <>
                  <line
                    x1={pt.x}
                    x2={pt.x}
                    y1={padTop}
                    y2={baselineY}
                    className="analytics-hover-guide"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={4.2}
                    className="analytics-velocity-dot"
                  />
                </>
              ) : null}
            </g>
          );
        })}

        <text x={padLeft + 2} y={12} className="analytics-axis-label">
          Peak {metrics.maxVelocity.toFixed(2)}%
        </text>
        <text x={padLeft} y={height - 6} className="analytics-axis-label">
          {firstDate}
        </text>
        <text
          x={padLeft + plotWidth / 2}
          y={height - 6}
          textAnchor="middle"
          className="analytics-axis-label"
        >
          {midDate}
        </text>
        <text
          x={width - padRight}
          y={height - 6}
          textAnchor="end"
          className="analytics-axis-label"
        >
          {lastDate}
        </text>
      </svg>
    </div>
  );
}

export function DistributionBarList({
  items = [],
  tokenSymbol = "",
  variant = "bands",
  emptyMessage,
}) {
  const { t } = useI18n();
  const rows = Array.isArray(items) ? items : [];
  if (rows.length === 0) {
    return (
      <div className="analytics-chart-empty" role="status">
        {emptyMessage || t("analytics.chartNoDistData")}
      </div>
    );
  }

  return (
    <div className="analytics-distribution-list">
      {rows.map((item) => {
        const pct = Math.max(0, Math.min(100, Number(item?.supplySharePct ?? 0)));
        const holderCount = Number(item?.holderCount ?? 0);
        const totalBalance = Number(item?.totalBalance ?? 0);
        const visualWidth = pct > 0 ? Math.max(3, pct) : holderCount > 0 ? 1.5 : 0;

        return (
          <div
            key={item.band || item.label}
            className="analytics-distribution-row"
            title={`${item.label}${item.rangeLabel ? ` (${item.rangeLabel})` : ""}: ${holderCount.toLocaleString()} wallets · ${pct.toFixed(2)}% of tracked supply (${fmtTokenAmount(totalBalance)} ${tokenSymbol})`}
          >
            <div className="analytics-distribution-head">
              <span className="analytics-distribution-name">
                <strong>{item.label}</strong>
                {item.rangeLabel ? (
                  <span className="analytics-distribution-range">
                    {item.rangeLabel}
                  </span>
                ) : null}
              </span>
              <span className="analytics-distribution-metrics">
                <span>{holderCount.toLocaleString()}w</span>
                <strong>{pct.toFixed(1)}%</strong>
              </span>
            </div>
            <div className="analytics-distribution-track">
              <div
                className={`analytics-distribution-fill is-${variant} is-band-${item.band}`}
                style={{ width: `${visualWidth}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
