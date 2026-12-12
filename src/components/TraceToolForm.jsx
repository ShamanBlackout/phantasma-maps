import { TRACE_PATH_COLOR_PALETTE } from "../config/appConfig";
import { fmtTokenAmount, formatUtcDateTime } from "../lib/format";
import { useI18n } from "../i18n/I18nContext";

function compactId(value, head = 6, tail = 4) {
  const text = String(value || "");
  return text.length > head + tail + 1
    ? `${text.slice(0, head)}…${text.slice(-tail)}`
    : text;
}

function TraceHopList({ hops, pathNumber, tokenSymbol, txExplorerBase }) {
  const { t } = useI18n();
  return (
    <ol
      className="map-trace-hop-list"
      aria-label={t("trace.pathAria", { num: pathNumber })}
    >
      {hops.map((hop, hopIndex) => {
        const fromAddress = String(hop?.fromAddress || "");
        const toAddress = String(hop?.toAddress || "");
        const transactionCount = Number(hop?.transactionCount) || 0;
        const isCapped = hop?.transactionCountCapped === true;
        const transactions = Array.isArray(hop?.transactions)
          ? hop.transactions
          : [];
        const sentKey =
          transactionCount === 1 && !isCapped
            ? "trace.sentTransfer"
            : "trace.sentTransferPlural";
        const latestKey =
          transactions.length === 1
            ? "trace.latestTransfer"
            : "trace.latestTransferPlural";
        return (
          <li
            key={`${fromAddress}->${toAddress}-${hopIndex}`}
            className="map-trace-hop"
          >
            <div className="map-trace-hop-route" translate="no">
              <span title={fromAddress}>{compactId(fromAddress)}</span>
              {" → "}
              <span title={toAddress}>{compactId(toAddress)}</span>
            </div>
            <div className="map-trace-hop-stats">
              {t(sentKey, {
                prefix: isCapped ? "≥" : "",
                amount: fmtTokenAmount(Number(hop?.totalVolume) || 0),
                symbol: tokenSymbol,
                count: transactionCount.toLocaleString(),
                plus: isCapped ? "+" : "",
              })}
            </div>
            {transactions.length ? (
              <details className="map-trace-hop-details">
                <summary>
                  {t(latestKey, {
                    count: transactions.length.toLocaleString(),
                  })}
                </summary>
                <ul>
                  {transactions.map((transaction) => {
                    const txHash = String(transaction?.txHash || "");
                    return (
                      <li key={`${txHash}-${transaction?.eventIndex}`}>
                        <span translate="no">
                          {fmtTokenAmount(Number(transaction?.amount) || 0)}{" "}
                          {tokenSymbol}
                        </span>
                        <span translate="no">
                          {transaction?.timestamp
                            ? formatUtcDateTime(transaction.timestamp)
                            : t("trace.timeUnknown")}
                        </span>
                        {txHash ? (
                          <a
                            href={`${txExplorerBase}${encodeURIComponent(txHash)}`}
                            target="_blank"
                            rel="noreferrer noopener"
                            title={t("trace.openTxHashTitle", { hash: txHash })}
                            translate="no"
                          >
                            {compactId(txHash, 8, 6)} ↗
                          </a>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </details>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export default function TraceToolForm({
  activeTraceStatus,
  buildTraceOptionLabel,
  effectiveStatsCollapsed,
  handleShowAllTraceDbPaths,
  handleShowTraceDbPath,
  handleTraceToolSubmit,
  isMobileViewport,
  isTraceDbPathsLoading,
  isTracePaletteDocked,
  isTraceSearchReady,
  primaryTraceDbPathNodePath,
  selectedTraceDbPathKey,
  setIsTraceToolOpen,
  setSelectedTraceDbPathKey,
  setTraceFromNodeId,
  setTraceFromQuery,
  setTraceToNodeId,
  setTraceToQuery,
  tokenSymbol = "",
  traceDbPathHighlights,
  traceDbPaths,
  traceFromNodeId,
  traceFromOptions,
  traceFromQuery,
  traceListedDbPaths,
  traceToNodeId,
  traceToolPanelRef,
  traceToOptions,
  traceToQuery,
  txExplorerBase = "",
  showFeatureTip = false,
  onDismissFeatureTip,
}) {
  const { t } = useI18n();
  return (
    <form
      ref={traceToolPanelRef}
      id="map-trace-tool"
      className="map-trace-tool"
      role="group"
      aria-label={t("trace.toolAria")}
      onSubmit={handleTraceToolSubmit}
      style={{
        left: isTracePaletteDocked ? "12px" : undefined,
        right: isTracePaletteDocked
          ? "12px"
          : effectiveStatsCollapsed
            ? "80px"
            : "304px",
        top: isTracePaletteDocked ? "108px" : "268px",
        width: isTracePaletteDocked ? "auto" : undefined,
        maxWidth: isTracePaletteDocked ? "none" : undefined,
        maxHeight: isTracePaletteDocked
          ? "calc(100vh - 132px)"
          : undefined,
      }}
    >
      <div className="map-trace-tool-header">
        <div className="map-trace-tool-header-title">
          <strong>{t("trace.title")}</strong>
        </div>
        <div className="map-trace-tool-header-actions">
          <button
            type="button"
            className="map-trace-submit map-trace-path-action"
            onClick={() => setIsTraceToolOpen(false)}
          >
            {t("common.hide")}
          </button>
        </div>
      </div>
      <div className="map-trace-tool-body">
        {showFeatureTip ? (
          <div className="feature-tip-banner" role="note">
            <span>{t("trace.tipBanner")}</span>
            <button
              type="button"
              className="feature-tip-dismiss"
              onClick={onDismissFeatureTip}
              aria-label={t("trace.dismissTipAria")}
            >
              {t("common.gotIt")}
            </button>
          </div>
        ) : null}
        <label>
          <span>{t("trace.fromWallet")}</span>
          <input
            type="text"
            className="map-trace-search"
            value={traceFromQuery}
            onChange={(event) => {
              setTraceFromQuery(event.target.value);
              setSelectedTraceDbPathKey("");
              setTraceFromNodeId("");
            }}
            placeholder={t("trace.fromPlaceholder")}
            aria-label="Search source wallet"
          />
          <select
            className="map-trace-select"
            size={isMobileViewport ? 4 : 6}
            value={traceFromNodeId}
            onChange={(event) => {
              setSelectedTraceDbPathKey("");
              setTraceFromNodeId(event.target.value);
            }}
            aria-label={t("trace.selectSourceAria")}
          >
            <option value="">{t("trace.selectSourceDefault")}</option>
            {traceFromOptions.length ? (
              traceFromOptions.map((node) => (
                <option key={node.id} value={node.id}>
                  {buildTraceOptionLabel(node)}
                </option>
              ))
            ) : (
              <option value="" disabled>
                {t("common.unknown")}
              </option>
            )}
          </select>
        </label>
        <label>
          <span>{t("trace.toWallet")}</span>
          <input
            type="text"
            className="map-trace-search"
            value={traceToQuery}
            onChange={(event) => {
              setTraceToQuery(event.target.value);
              setSelectedTraceDbPathKey("");
              setTraceToNodeId("");
            }}
            placeholder={t("trace.toPlaceholder")}
            aria-label="Search destination wallet"
          />
          <select
            className="map-trace-select"
            size={isMobileViewport ? 4 : 6}
            value={traceToNodeId}
            onChange={(event) => {
              setSelectedTraceDbPathKey("");
              setTraceToNodeId(event.target.value);
            }}
            aria-label={t("trace.selectDestAria")}
          >
            <option value="">{t("trace.selectDestDefault")}</option>
            {traceToOptions.length ? (
              traceToOptions.map((node) => (
                <option key={node.id} value={node.id}>
                  {buildTraceOptionLabel(node)}
                </option>
              ))
            ) : (
              <option value="" disabled>
                {t("common.unknown")}
              </option>
            )}
          </select>
        </label>
        <div className="map-trace-actions">
          {traceDbPathHighlights.length > 1 ? (
            <button
              type="button"
              className="map-trace-submit map-trace-path-action"
              onClick={handleShowAllTraceDbPaths}
              disabled={!selectedTraceDbPathKey}
            >
              {t("trace.showAllPaths")}
            </button>
          ) : null}
          <button
            type="submit"
            className="map-trace-submit"
            disabled={!isTraceSearchReady || isTraceDbPathsLoading}
          >
            {isTraceDbPathsLoading
              ? t("trace.findingPaths")
              : t("trace.findPaths")}
          </button>
          {traceDbPaths.length ? (
            <button
              type="button"
              className="map-trace-submit map-trace-path-action"
              onClick={() =>
                handleShowTraceDbPath(primaryTraceDbPathNodePath)
              }
            >
              {selectedTraceDbPathKey
                ? t("trace.showAll")
                : t("trace.showAllPaths")}
            </button>
          ) : null}
        </div>
        <div className="map-trace-status" aria-live="polite">
          {isTraceDbPathsLoading ? (
            <span className="map-trace-score-badge">
              {t("trace.findingPaths")}
            </span>
          ) : null}
          {activeTraceStatus}
        </div>
        {traceListedDbPaths.length ? (
          <>
            <div
              className="map-trace-path-list"
              aria-label={t("trace.legendAria")}
            >
              {traceListedDbPaths.map((item, index) => {
                const nodePath = Array.isArray(item?.nodePath)
                  ? item.nodePath
                  : [];
                const pathKey = nodePath.join("->");
                const pathColor =
                  TRACE_PATH_COLOR_PALETTE[
                    index % TRACE_PATH_COLOR_PALETTE.length
                  ];
                return (
                  <div
                    key={`${pathKey}-${index}`}
                    className="map-trace-path-item"
                    style={{ borderLeft: `3px solid ${pathColor}` }}
                  >
                    <strong>
                      <button
                        type="button"
                        className="map-trace-path-swatch-button"
                        onClick={() =>
                          handleShowTraceDbPath(nodePath)
                        }
                        aria-label={t("trace.legendPathItem", {
                          num: index + 1,
                          hops: Number(item?.hopCount) || 0,
                        })}
                        title={t("trace.legendPathItem", {
                          num: index + 1,
                          hops: Number(item?.hopCount) || 0,
                        })}
                      >
                        <span
                          className="map-trace-path-swatch"
                          style={{ backgroundColor: pathColor }}
                          aria-hidden="true"
                        />
                      </button>
                      {t("trace.legendPathItem", {
                        num: index + 1,
                        hops: Number(item?.hopCount) || 0,
                      })}
                    </strong>
                    <span translate="no">{nodePath.join(" → ")}</span>
                    {Array.isArray(item?.hops) && item.hops.length ? (
                      <TraceHopList
                        hops={item.hops}
                        pathNumber={index + 1}
                        tokenSymbol={tokenSymbol}
                        txExplorerBase={txExplorerBase}
                      />
                    ) : null}
                    <button
                      type="button"
                      className="map-trace-submit map-trace-path-action"
                      onClick={() => handleShowTraceDbPath(nodePath)}
                    >
                      {t("trace.legendPathItem", {
                        num: index + 1,
                        hops: Number(item?.hopCount) || 0,
                      })}
                    </button>
                  </div>
                );
              })}
            </div>
            {traceDbPaths.length > traceListedDbPaths.length ? (
              <div className="map-trace-option-note">
                {t("trace.showingShown", {
                  shown: traceListedDbPaths.length.toLocaleString(),
                  total: traceDbPaths.length.toLocaleString(),
                })}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </form>
  );
}
