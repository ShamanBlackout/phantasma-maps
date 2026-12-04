import React, { useEffect, useState } from "react";
import SparklineSvg from "./SparklineSvg";
import TokenIcon from "./TokenIcon";
import { resolveWalletIdentity } from "../lib/walletLabels";

function SelectedNodeCard({
  node,
  copiedAddress,
  onCopyAddress,
  explorerBase,
  onClose,
  fmtSharePct,
  currentSupply,
  fmtTokenAmount,
  tokenName,
  fmtUsdAmount,
  tokenPrice,
  totalTransactionCount,
  sparklineData,
  canShowConnections,
  isConnectionsView,
  onShowConnections,
  connectionMinAmount,
  onConnectionMinAmountChange,
  onRefreshConnections,
  connectionMinPresets = [],
  onOpenTransactions,
  isTransactionsLoading,
  isActivityLoading,
  isWatchlisted = false,
  onToggleWatchlist,
  walletAlias = "",
  onSaveWalletAlias,
  onTraceFromWallet,
  onShareSnapshot,
  walletIntel = null,
  isWalletIntelLoading = false,
  tokenIconSet = null,
  onSwitchTokenAndLocateAddress,
}) {
  const hasMinimumConnectionBalance = Number(connectionMinAmount) > 0;
  const [isEditingAlias, setIsEditingAlias] = useState(false);
  const [aliasDraft, setAliasDraft] = useState(walletAlias || "");
  const [isLabelHistoryOpen, setIsLabelHistoryOpen] = useState(false);
  const identity = resolveWalletIdentity(node, walletAlias);

  useEffect(() => {
    setAliasDraft(walletAlias || "");
    setIsEditingAlias(false);
    setIsLabelHistoryOpen(false);
  }, [node?.id, walletAlias]);

  function handleAliasSubmit(event) {
    event.preventDefault();
    onSaveWalletAlias?.(node.id, aliasDraft);
    setIsEditingAlias(false);
  }

  const onChainSecondaryLabel =
    identity.customAlias &&
    (identity.systemLabel || identity.roleFull) &&
    identity.systemLabel !== identity.customAlias
      ? identity.systemLabel || identity.roleFull
      : "";

  const activityList = Array.isArray(sparklineData) ? sparklineData : [];
  const total30dTxs = activityList.reduce(
    (sum, day) => sum + (Number(day?.txCount) || 0),
    0,
  );
  const active30dDays = activityList.filter(
    (day) => (Number(day?.txCount) || 0) > 0,
  ).length;
  const total30dVolume = activityList.reduce(
    (sum, day) => sum + (Number(day?.volume) || 0),
    0,
  );
  const hasNetFlowMetric = activityList.some((day) =>
    Number.isFinite(Number(day?.netFlow)),
  );
  const total30dNetFlow = activityList.reduce(
    (sum, day) => sum + (Number(day?.netFlow) || 0),
    0,
  );
  const has30dActivity = total30dTxs > 0 || activityList.length > 0;

  return (
    <div className="map-selected-info is-active">
      <div className="map-selected-head">
        <div>
          <div className="map-selected-kicker-row">
            <span className="map-selected-kicker">Wallet profile</span>
            <span className="map-selected-type-pill">
              {node.type || "holder"}
            </span>
            {identity.roleShort ? (
              <span
                className={`wallet-role-pill ${identity.roleTone}`}
                title={identity.roleDescription || identity.roleFull}
              >
                {identity.roleShort}
              </span>
            ) : null}
            {identity.isVerifiedSource || identity.confidencePct !== null ? (
              <span
                className={`wallet-confidence-pill ${identity.isVerifiedSource ? "is-verified" : ""}`}
                title={
                  identity.isVerifiedSource
                    ? "Verified from deterministic registry or manual curation"
                    : `Classifier confidence: ${identity.confidencePct}%`
                }
              >
                {identity.isVerifiedSource
                  ? "Verified"
                  : `${identity.confidencePct}% conf`}
              </span>
            ) : null}
          </div>
          <div className="map-selected-title">{identity.primaryName}</div>
          {onChainSecondaryLabel ? (
            <div className="map-selected-role-meta">
              On-chain: {onChainSecondaryLabel}
            </div>
          ) : null}
          <div className="map-selected-addr-row">
            <div className="map-selected-addr">{node.shortAddr}</div>
            <button
              type="button"
              className="map-selected-action"
              onClick={() => onCopyAddress(node.id)}
              aria-label="Copy address"
              title="Copy address"
            >
              {copiedAddress === node.id ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className={`map-selected-action map-selected-star-btn ${isWatchlisted ? "is-starred" : ""}`}
              onClick={() => onToggleWatchlist?.(node)}
              aria-pressed={isWatchlisted}
              aria-label={
                isWatchlisted
                  ? "Remove wallet from watchlist"
                  : "Star wallet to watchlist"
              }
              title={
                isWatchlisted ? "Remove from watchlist" : "Star to watchlist"
              }
            >
              {isWatchlisted ? "★ Starred" : "☆ Star"}
            </button>
            <button
              type="button"
              className="map-selected-action"
              onClick={() => setIsEditingAlias((editing) => !editing)}
              aria-label="Edit wallet nickname"
              title="Add or edit a personal wallet nickname"
            >
              {walletAlias ? "Rename" : "Nickname"}
            </button>
            <a
              className="map-selected-action"
              href={`${explorerBase}${encodeURIComponent(node.id)}`}
              target="_blank"
              rel="noreferrer noopener"
              aria-label="Open address on Phantasma Explorer"
              title="Open on Phantasma Explorer"
            >
              ↗
            </a>
          </div>
          {isEditingAlias ? (
            <form
              className="map-selected-alias-row"
              onSubmit={handleAliasSubmit}
            >
              <input
                type="text"
                className="map-selected-alias-input"
                value={aliasDraft}
                onChange={(event) => setAliasDraft(event.target.value)}
                placeholder="Personal wallet nickname..."
                aria-label="Wallet nickname"
                maxLength={48}
                autoFocus
              />
              <button type="submit" className="map-selected-action">
                Save
              </button>
              {walletAlias ? (
                <button
                  type="button"
                  className="map-selected-action"
                  onClick={() => {
                    onSaveWalletAlias?.(node.id, "");
                    setAliasDraft("");
                    setIsEditingAlias(false);
                  }}
                >
                  Clear
                </button>
              ) : null}
            </form>
          ) : null}
        </div>
        <button
          type="button"
          className="map-selected-close"
          onClick={onClose}
          aria-label="Close selected node card"
        >
          ×
        </button>
      </div>
      <div className="map-selected-grid">
        <div className="map-selected-stat">
          <span>Share</span>
          <strong>{fmtSharePct(node.value, currentSupply, node.pct)}</strong>
        </div>
        <div className="map-selected-stat">
          <span>Amount</span>
          <strong>
            {fmtTokenAmount(node.value)} {tokenName}
          </strong>
        </div>
        <div className="map-selected-stat">
          <span>USD Value</span>
          <strong>{fmtUsdAmount(node.value * tokenPrice)}</strong>
        </div>
        <div className="map-selected-stat">
          <span>Transactions</span>
          <strong>
            {isTransactionsLoading
              ? "Loading..."
              : totalTransactionCount.toLocaleString()}
          </strong>
        </div>
      </div>
      <div className="map-selected-note">
        This wallet is shown in the context of the active token graph and
        current view filters.
      </div>
      <div
        className={`map-selected-sparkline ${isActivityLoading && !has30dActivity ? "is-loading" : ""}`}
      >
        <div className="map-selected-sparkline-header">
          <span>Activity (30d)</span>
        </div>
        {isActivityLoading && !has30dActivity ? (
          <div className="map-selected-sparkline-loading-note">
            Loading activity timeline...
          </div>
        ) : !has30dActivity ? (
          <div className="map-selected-sparkline-empty">
            No non-gas transfers in the last 30 days.
          </div>
        ) : (
          <>
            <div className="map-selected-sparkline-metrics">
              <div className="map-selected-sparkline-metric">
                <span>Total txs</span>
                <strong>{total30dTxs.toLocaleString()}</strong>
              </div>
              <div className="map-selected-sparkline-metric">
                <span>Active days</span>
                <strong>{active30dDays}</strong>
              </div>
              <div className="map-selected-sparkline-metric">
                <span>30d Vol</span>
                <strong>{fmtTokenAmount(total30dVolume)}</strong>
              </div>
              <div className="map-selected-sparkline-metric">
                <span>Net flow</span>
                <strong
                  className={
                    hasNetFlowMetric
                      ? total30dNetFlow > 0
                        ? "is-positive"
                        : total30dNetFlow < 0
                          ? "is-negative"
                          : ""
                      : ""
                  }
                >
                  {hasNetFlowMetric
                    ? `${total30dNetFlow > 0 ? "+" : total30dNetFlow < 0 ? "-" : ""}${fmtTokenAmount(Math.abs(total30dNetFlow))}`
                    : "—"}
                </strong>
              </div>
            </div>
            <SparklineSvg
              data={activityList}
              windowDays={30}
              height={56}
            />
          </>
        )}
      </div>
      {(() => {
        const otherHoldings = (
          Array.isArray(walletIntel?.holdings) ? walletIntel.holdings : []
        ).filter((item) => !item?.isCurrentToken && item?.tokenSymbol);
        const walletCentrality = walletIntel?.centrality || null;
        const walletLabelHistory = Array.isArray(walletIntel?.labelHistory)
          ? walletIntel.labelHistory
          : [];
        if (
          !isWalletIntelLoading &&
          !walletCentrality &&
          otherHoldings.length === 0 &&
          walletLabelHistory.length === 0
        ) {
          return null;
        }

        return (
          <div
            className="wallet-intel-section"
            aria-label="Wallet network and cross-token intelligence"
          >
            {isWalletIntelLoading && !walletIntel ? (
              <div className="wallet-intel-loading">
                Loading network &amp; portfolio intel...
              </div>
            ) : null}

            {walletCentrality ? (
              <div className="wallet-centrality-strip">
                <div className="wallet-centrality-stat">
                  <span>Centrality</span>
                  <strong>
                    {Number(walletCentrality.centralityScore ?? 0).toFixed(1)}
                    /100
                  </strong>
                </div>
                <div className="wallet-centrality-stat">
                  <span>Rank</span>
                  <strong>
                    #
                    {Number(walletCentrality.rank ?? 0).toLocaleString()}
                    {walletCentrality.totalConnectedNodes
                      ? ` / ${Number(walletCentrality.totalConnectedNodes).toLocaleString()}`
                      : ""}
                  </strong>
                </div>
                <div className="wallet-centrality-stat">
                  <span>Partners</span>
                  <strong>
                    {Number(walletCentrality.degree ?? 0).toLocaleString()}
                  </strong>
                </div>
              </div>
            ) : null}

            {otherHoldings.length > 0 ? (
              <div className="wallet-portfolio-block">
                <div className="wallet-intel-kicker">Also holds</div>
                <div className="wallet-portfolio-chips">
                  {otherHoldings.map((holding) => (
                    <button
                      key={holding.tokenSymbol}
                      type="button"
                      className="wallet-portfolio-chip"
                      onClick={() =>
                        onSwitchTokenAndLocateAddress?.(
                          holding.tokenSymbol,
                          node.id,
                        )
                      }
                      title={`Switch to ${holding.tokenSymbol} and locate ${node.shortAddr || node.id} (${fmtTokenAmount(holding.balance)} ${holding.tokenSymbol})`}
                    >
                      <TokenIcon
                        symbol={holding.tokenSymbol}
                        hasOnChainIcon={Boolean(
                          tokenIconSet?.has(holding.tokenSymbol),
                        )}
                        size={13}
                      />
                      <span className="wallet-portfolio-symbol">
                        {holding.tokenSymbol}
                      </span>
                      <span className="wallet-portfolio-bal">
                        {fmtTokenAmount(holding.balance)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {walletLabelHistory.length > 0 ? (
              <div className="wallet-label-history-block">
                <button
                  type="button"
                  className="wallet-label-history-toggle"
                  aria-expanded={isLabelHistoryOpen}
                  onClick={() => setIsLabelHistoryOpen((open) => !open)}
                >
                  <span>Label history ({walletLabelHistory.length})</span>
                  <span aria-hidden="true">
                    {isLabelHistoryOpen ? "▴" : "▾"}
                  </span>
                </button>
                {isLabelHistoryOpen ? (
                  <div className="wallet-label-history-list">
                    {walletLabelHistory.map((entry) => (
                      <div key={entry.id} className="wallet-label-history-row">
                        <span className="wallet-label-transition-text">
                          {entry.previousLabel || "Unlabeled"} →{" "}
                          <strong>{entry.newLabel || "Unlabeled"}</strong>
                        </span>
                        <span className="wallet-label-transition-date">
                          {String(entry.changedAt || "").slice(0, 10)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })()}
      <div className="selected-node-actions">
        <div className="map-selected-actions-title">Actions</div>
        <div className="map-selected-connection-filter">
          <label htmlFor="selected-node-connection-min">
            Minimum connected wallet balance ({tokenName})
          </label>
          <input
            id="selected-node-connection-min"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={connectionMinAmount}
            onChange={(event) =>
              onConnectionMinAmountChange?.(event.target.value)
            }
            placeholder="All connections"
          />
          {Array.isArray(connectionMinPresets) &&
          connectionMinPresets.length ? (
            <div
              className="map-selected-connection-presets"
              aria-label="Minimum filter presets"
            >
              {connectionMinPresets.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  className="map-selected-connection-preset"
                  onClick={() => onConnectionMinAmountChange?.(preset.value)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          ) : null}
          <div className="map-selected-connection-filter-hint">
            Filters by each connected wallet's current balance. Clear the field
            to show all.
          </div>
        </div>
        {canShowConnections ? (
          <button
            type="button"
            className="map-selected-show-transfers"
            onClick={() => onShowConnections(node.id)}
          >
            Show Connections
          </button>
        ) : null}
        {isConnectionsView && hasMinimumConnectionBalance ? (
          <button
            type="button"
            className="map-selected-show-transfers"
            onClick={() => onRefreshConnections?.()}
          >
            Reset Minimum Filter
          </button>
        ) : null}
        <button
          type="button"
          className="map-selected-show-transfers is-secondary"
          onClick={onOpenTransactions}
        >
          Show All Transactions
        </button>
        <div className="map-selected-action-row">
          <button
            type="button"
            className="map-selected-show-transfers is-secondary"
            onClick={() => onTraceFromWallet?.(node)}
          >
            Trace from Wallet
          </button>
          <button
            type="button"
            className="map-selected-show-transfers is-secondary"
            onClick={() => onShareSnapshot?.(node)}
          >
            Share Snapshot
          </button>
        </div>
      </div>
    </div>
  );
}

export default React.memo(SelectedNodeCard);
