import React, { useEffect, useState } from "react";
import SparklineSvg from "./SparklineSvg";
import TokenIcon from "./TokenIcon";
import { resolveWalletIdentity } from "../lib/walletLabels";
import { useI18n } from "../i18n/I18nContext";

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
  const { t } = useI18n();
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
            <span className="map-selected-kicker">
              {t("selected.walletProfile")}
            </span>
            <span className="map-selected-type-pill">
              {node.type || t("selected.holderFallback")}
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
                    ? t("selected.verifiedTitle")
                    : t("selected.confidenceTitle", {
                        pct: identity.confidencePct,
                      })
                }
              >
                {identity.isVerifiedSource
                  ? t("selected.verified")
                  : t("selected.confidencePill", {
                      pct: identity.confidencePct,
                    })}
              </span>
            ) : null}
          </div>
          <div className="map-selected-title" translate="no">
            {identity.primaryName}
          </div>
          {onChainSecondaryLabel ? (
            <div className="map-selected-role-meta">
              {t("selected.onChainMeta", { label: onChainSecondaryLabel })}
            </div>
          ) : null}
          <div className="map-selected-addr-row">
            <div className="map-selected-addr" translate="no">
              {node.shortAddr}
            </div>
            <button
              type="button"
              className="map-selected-action"
              onClick={() => onCopyAddress(node.id)}
              aria-label={t("selected.copyAddress")}
              title={t("selected.copyAddress")}
            >
              {copiedAddress === node.id
                ? t("common.copied")
                : t("common.copy")}
            </button>
            <button
              type="button"
              className={`map-selected-action map-selected-star-btn ${isWatchlisted ? "is-starred" : ""}`}
              onClick={() => onToggleWatchlist?.(node)}
              aria-pressed={isWatchlisted}
              aria-label={
                isWatchlisted
                  ? t("selected.unstarWalletAria")
                  : t("selected.starWalletAria")
              }
              title={
                isWatchlisted
                  ? t("selected.unstarTitle")
                  : t("selected.starTitle")
              }
            >
              {isWatchlisted ? t("selected.starred") : t("selected.star")}
            </button>
            <button
              type="button"
              className="map-selected-action"
              onClick={() => setIsEditingAlias((editing) => !editing)}
              aria-label={t("selected.editNicknameAria")}
              title={t("selected.editNicknameTitle")}
            >
              {walletAlias ? t("selected.rename") : t("selected.nickname")}
            </button>
            <a
              className="map-selected-action"
              href={`${explorerBase}${encodeURIComponent(node.id)}`}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={t("common.openAddressExplorer")}
              title={t("common.openAddressExplorerShort")}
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
                placeholder={t("selected.nicknamePlaceholder")}
                aria-label={t("selected.nicknameAria")}
                maxLength={48}
                autoFocus
              />
              <button type="submit" className="map-selected-action">
                {t("common.save")}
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
                  {t("common.clear")}
                </button>
              ) : null}
            </form>
          ) : null}
        </div>
        <button
          type="button"
          className="map-selected-close"
          onClick={onClose}
          aria-label={t("selected.closeCardAria")}
        >
          ×
        </button>
      </div>
      <div className="map-selected-grid">
        <div className="map-selected-stat">
          <span>{t("selected.share")}</span>
          <strong>{fmtSharePct(node.value, currentSupply, node.pct)}</strong>
        </div>
        <div className="map-selected-stat">
          <span>{t("selected.amount")}</span>
          <strong translate="no">
            {fmtTokenAmount(node.value)} {tokenName}
          </strong>
        </div>
        <div className="map-selected-stat">
          <span>{t("selected.usdValue")}</span>
          <strong translate="no">
            {fmtUsdAmount(node.value * tokenPrice)}
          </strong>
        </div>
        <div className="map-selected-stat">
          <span>{t("selected.transactions")}</span>
          <strong>
            {isTransactionsLoading
              ? t("common.loading")
              : totalTransactionCount.toLocaleString()}
          </strong>
        </div>
      </div>
      <div className="map-selected-note">{t("selected.contextNote")}</div>
      <div
        className={`map-selected-sparkline ${isActivityLoading && !has30dActivity ? "is-loading" : ""}`}
      >
        <div className="map-selected-sparkline-header">
          <span>{t("selected.activity30d")}</span>
        </div>
        {isActivityLoading && !has30dActivity ? (
          <div className="map-selected-sparkline-loading-note">
            {t("selected.loadingActivity")}
          </div>
        ) : !has30dActivity ? (
          <div className="map-selected-sparkline-empty">
            {t("selected.emptyActivity")}
          </div>
        ) : (
          <>
            <div className="map-selected-sparkline-metrics">
              <div className="map-selected-sparkline-metric">
                <span>{t("selected.totalTxs")}</span>
                <strong>{total30dTxs.toLocaleString()}</strong>
              </div>
              <div className="map-selected-sparkline-metric">
                <span>{t("selected.activeDays")}</span>
                <strong>{active30dDays}</strong>
              </div>
              <div className="map-selected-sparkline-metric">
                <span>{t("selected.vol30d")}</span>
                <strong translate="no">{fmtTokenAmount(total30dVolume)}</strong>
              </div>
              <div className="map-selected-sparkline-metric">
                <span>{t("selected.netFlow")}</span>
                <strong
                  translate="no"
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
            aria-label={t("selected.intelSectionAria")}
          >
            {isWalletIntelLoading && !walletIntel ? (
              <div className="wallet-intel-loading">
                {t("selected.loadingIntel")}
              </div>
            ) : null}

            {walletCentrality ? (
              <div className="wallet-centrality-strip">
                <div className="wallet-centrality-stat">
                  <span>{t("selected.centrality")}</span>
                  <strong>
                    {Number(walletCentrality.centralityScore ?? 0).toFixed(1)}
                    /100
                  </strong>
                </div>
                <div className="wallet-centrality-stat">
                  <span>{t("selected.rank")}</span>
                  <strong>
                    #
                    {Number(walletCentrality.rank ?? 0).toLocaleString()}
                    {walletCentrality.totalConnectedNodes
                      ? ` / ${Number(walletCentrality.totalConnectedNodes).toLocaleString()}`
                      : ""}
                  </strong>
                </div>
                <div className="wallet-centrality-stat">
                  <span>{t("selected.partners")}</span>
                  <strong>
                    {Number(walletCentrality.degree ?? 0).toLocaleString()}
                  </strong>
                </div>
              </div>
            ) : null}

            {otherHoldings.length > 0 ? (
              <div className="wallet-portfolio-block">
                <div className="wallet-intel-kicker">
                  {t("selected.alsoHolds")}
                </div>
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
                      title={t("selected.switchAndLocate", {
                        symbol: holding.tokenSymbol,
                        addr: node.shortAddr || node.id,
                        amount: fmtTokenAmount(holding.balance),
                      })}
                    >
                      <TokenIcon
                        symbol={holding.tokenSymbol}
                        hasOnChainIcon={Boolean(
                          tokenIconSet?.has(holding.tokenSymbol),
                        )}
                        size={13}
                      />
                      <span className="wallet-portfolio-symbol" translate="no">
                        {holding.tokenSymbol}
                      </span>
                      <span className="wallet-portfolio-bal" translate="no">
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
                  <span>
                    {t("selected.labelHistory", {
                      count: walletLabelHistory.length,
                    })}
                  </span>
                  <span aria-hidden="true">
                    {isLabelHistoryOpen ? "▴" : "▾"}
                  </span>
                </button>
                {isLabelHistoryOpen ? (
                  <div className="wallet-label-history-list">
                    {walletLabelHistory.map((entry) => (
                      <div key={entry.id} className="wallet-label-history-row">
                        <span className="wallet-label-transition-text">
                          {entry.previousLabel || t("common.unlabeled")} →{" "}
                          <strong>
                            {entry.newLabel || t("common.unlabeled")}
                          </strong>
                        </span>
                        <span className="wallet-label-transition-date" translate="no">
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
        <div className="map-selected-actions-title">{t("selected.actions")}</div>
        <div className="map-selected-connection-filter">
          <label htmlFor="selected-node-connection-min">
            {t("selected.minBalanceLabel", { token: tokenName })}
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
            placeholder={t("selected.minBalancePlaceholder")}
          />
          {Array.isArray(connectionMinPresets) &&
          connectionMinPresets.length ? (
            <div
              className="map-selected-connection-presets"
              aria-label={t("selected.minFilterPresetsAria")}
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
            {t("selected.minBalanceHint")}
          </div>
        </div>
        {canShowConnections ? (
          <button
            type="button"
            className="map-selected-show-transfers"
            onClick={() => onShowConnections(node.id)}
          >
            {t("selected.showConnections")}
          </button>
        ) : null}
        {isConnectionsView && hasMinimumConnectionBalance ? (
          <button
            type="button"
            className="map-selected-show-transfers"
            onClick={() => onRefreshConnections?.()}
          >
            {t("selected.resetMinFilter")}
          </button>
        ) : null}
        <button
          type="button"
          className="map-selected-show-transfers is-secondary"
          onClick={onOpenTransactions}
        >
          {t("selected.showAllTransactions")}
        </button>
        <div className="map-selected-action-row">
          <button
            type="button"
            className="map-selected-show-transfers is-secondary"
            onClick={() => onTraceFromWallet?.(node)}
          >
            {t("selected.traceFromWallet")}
          </button>
          <button
            type="button"
            className="map-selected-show-transfers is-secondary"
            onClick={() => onShareSnapshot?.(node)}
          >
            {t("selected.shareSnapshot")}
          </button>
        </div>
      </div>
    </div>
  );
}

export default React.memo(SelectedNodeCard);
