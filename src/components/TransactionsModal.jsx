import React, { useLayoutEffect, useRef } from "react";
import { useI18n } from "../i18n/I18nContext";

const EVENT_KIND_OPTIONS = [
  { value: "all", labelKey: "transactions.typeAll" },
  { value: "transfer", labelKey: "transactions.typeTransfer" },
  { value: "mint", labelKey: "transactions.typeMint" },
  { value: "burn", labelKey: "transactions.typeBurn" },
  { value: "gas_fee", labelKey: "transactions.typeGasFee" },
];

function formatEventKindBadge(eventKind, t) {
  const kind = String(eventKind || "transfer")
    .trim()
    .toLowerCase();
  if (kind === "gas_fee") {
    return { label: t("transactions.typeGasFee"), className: "is-gas-fee" };
  }
  if (kind === "mint") {
    return { label: t("transactions.typeMint"), className: "is-mint" };
  }
  if (kind === "burn") {
    return { label: t("transactions.typeBurn"), className: "is-burn" };
  }
  return { label: t("transactions.typeTransfer"), className: "is-transfer" };
}

function TransactionsModal({
  isOpen,
  selectedNode,
  closeTransfersModal,
  isSelectedNodeTransactionsLoading,
  selectedNodeApiTransactionsError,
  isTransactionsExporting,
  transactionsExportStatus,
  exportMenuRef,
  isExportMenuOpen,
  setIsExportMenuOpen,
  exportTransactions,
  resetAllTransactionFilters,
  dirFilterRef,
  counterpartyFilterRef,
  timeFilterRef,
  amountFilterRef,
  usdFilterRef,
  activeTransactionFilter,
  setActiveTransactionFilter,
  hasDirFilter,
  hasCounterpartyFilter,
  hasTimeFilter,
  hasAmountFilter,
  hasUsdFilter,
  transactionDirFilter,
  setTransactionDirFilter,
  transactionEventKindFilter = "all",
  setTransactionEventKindFilter,
  transactionIncludeGasFees = false,
  setTransactionIncludeGasFees,
  transactionCounterpartyFilter,
  setTransactionCounterpartyFilter,
  transactionStartTime,
  setTransactionStartTime,
  transactionEndTime,
  setTransactionEndTime,
  transactionMinAmount,
  setTransactionMinAmount,
  transactionMaxAmount,
  setTransactionMaxAmount,
  transactionMinUsd,
  setTransactionMinUsd,
  transactionMaxUsd,
  setTransactionMaxUsd,
  transactionSortBy,
  transactionSortDirection,
  handleTransactionSortToggle,
  filteredTransactions,
  pagedTransactions,
  nodeById,
  setSelectedNode,
  onFocusNode,
  handleCopyAddress,
  copiedAddress,
  explorerBase,
  fmtTokenAmount,
  fmtUsdAmount,
  handleCopyTransactionHash,
  copiedTxHash,
  txExplorerBase,
  transactionPageCount,
  setTransactionPage,
  transactionPage,
  totalTransactionCount,
}) {
  const { t } = useI18n();
  const backdropRef = useRef(null);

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
          "--transfers-modal-top-offset",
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

  if (!isOpen || !selectedNode) return null;

  const isExportDisabled =
    isTransactionsExporting || isSelectedNodeTransactionsLoading;
  const activeFilterChips = [];
  if (hasDirFilter) {
    activeFilterChips.push({
      key: "dir",
      label: t("transactions.chipDir", { dir: transactionDirFilter }),
      onClear: () => setTransactionDirFilter("all"),
    });
  }
  if (transactionEventKindFilter && transactionEventKindFilter !== "all") {
    activeFilterChips.push({
      key: "eventKind",
      label: t("transactions.chipType", {
        label: formatEventKindBadge(transactionEventKindFilter, t).label,
      }),
      onClear: () => setTransactionEventKindFilter?.("all"),
    });
  }
  if (transactionIncludeGasFees && transactionEventKindFilter === "all") {
    activeFilterChips.push({
      key: "includeGasFees",
      label: t("transactions.chipIncludingGas"),
      onClear: () => setTransactionIncludeGasFees?.(false),
    });
  }
  if (hasCounterpartyFilter) {
    activeFilterChips.push({
      key: "counterparty",
      label: t("transactions.chipCounterparty", {
        value: transactionCounterpartyFilter,
      }),
      onClear: () => setTransactionCounterpartyFilter(""),
    });
  }
  if (hasTimeFilter) {
    activeFilterChips.push({
      key: "time",
      label: t("transactions.chipTimeActive"),
      onClear: () => {
        setTransactionStartTime("");
        setTransactionEndTime("");
      },
    });
  }
  if (hasAmountFilter) {
    activeFilterChips.push({
      key: "amount",
      label: t("transactions.chipAmountActive"),
      onClear: () => {
        setTransactionMinAmount("");
        setTransactionMaxAmount("");
      },
    });
  }
  if (hasUsdFilter) {
    activeFilterChips.push({
      key: "usd",
      label: t("transactions.chipUsdActive"),
      onClear: () => {
        setTransactionMinUsd("");
        setTransactionMaxUsd("");
      },
    });
  }

  return (
    <div
      className="transfers-modal-backdrop"
      onClick={closeTransfersModal}
      ref={backdropRef}
    >
      <div
        className="transfers-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="transfers-modal-head">
          <div className="transfers-modal-head-rail" aria-hidden="true" />
          <div className="transfers-modal-head-top">
            <div className="transfers-modal-head-info">
              <div className="transfers-modal-kicker">
                {t("transactions.kicker")}
              </div>
              <div className="transfers-modal-head-title-row">
                <h3 className="transfers-modal-title">
                  {t("transactions.title")}
                </h3>
                <p className="transfers-modal-subtitle">
                  {t("transactions.walletLabel", {
                    addr: selectedNode.shortAddr,
                  })}
                </p>
              </div>
              {setTransactionEventKindFilter || setTransactionIncludeGasFees ? (
                <div className="transactions-type-toolbar">
                  {setTransactionEventKindFilter ? (
                    <div
                      className="transactions-type-pills"
                      role="group"
                      aria-label={t("transactions.filterByEventAria")}
                    >
                      {EVENT_KIND_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          className={`transactions-type-pill ${transactionEventKindFilter === option.value ? "is-active" : ""}`}
                          onClick={() =>
                            setTransactionEventKindFilter(option.value)
                          }
                          aria-pressed={
                            transactionEventKindFilter === option.value
                          }
                        >
                          {t(option.labelKey)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {setTransactionIncludeGasFees ? (
                    <button
                      type="button"
                      className={`transactions-gas-toggle ${transactionIncludeGasFees || transactionEventKindFilter === "gas_fee" ? "is-active" : ""}`}
                      onClick={() => {
                        if (transactionEventKindFilter !== "all") {
                          setTransactionEventKindFilter?.("all");
                        }
                        setTransactionIncludeGasFees((value) => !value);
                      }}
                      aria-pressed={Boolean(
                        transactionIncludeGasFees ||
                          transactionEventKindFilter === "gas_fee",
                      )}
                      title={t("transactions.gasToggleTitle")}
                    >
                      {transactionIncludeGasFees
                        ? t("transactions.gasFeesShown")
                        : t("transactions.includeGasFees")}
                    </button>
                  ) : null}
                </div>
              ) : null}
              {isSelectedNodeTransactionsLoading ? (
                <span className="transfers-modal-status transfers-modal-status-loading">
                  {t("transactions.loadingFromApi")}
                </span>
              ) : null}
              {selectedNodeApiTransactionsError ? (
                <span className="transfers-modal-status transfers-modal-status-error">
                  {selectedNodeApiTransactionsError}
                </span>
              ) : null}
              {transactionsExportStatus ? (
                <span
                  className={`transfers-modal-status ${isTransactionsExporting ? "transfers-modal-status-loading" : ""}`}
                >
                  {transactionsExportStatus}
                </span>
              ) : null}
            </div>
            <div className="transfers-modal-head-actions">
              <div className="transactions-export" ref={exportMenuRef}>
                <button
                  type="button"
                  className="transactions-export-btn"
                  onClick={() => setIsExportMenuOpen((open) => !open)}
                  disabled={isExportDisabled}
                  title={
                    isSelectedNodeTransactionsLoading
                      ? t("transactions.exportLoadingTitle")
                      : undefined
                  }
                >
                  {isTransactionsExporting
                    ? t("transactions.exporting")
                    : t("transactions.exportBtn")}
                </button>
                {isExportMenuOpen && (
                  <div className="transactions-export-menu">
                    <button
                      type="button"
                      className="transactions-export-item"
                      onClick={() => exportTransactions("json")}
                      disabled={isExportDisabled}
                    >
                      {t("transactions.exportJson")}
                    </button>
                    <button
                      type="button"
                      className="transactions-export-item"
                      onClick={() => exportTransactions("excel")}
                      disabled={isExportDisabled}
                    >
                      {t("transactions.exportExcel")}
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                className="transactions-reset-all"
                onClick={resetAllTransactionFilters}
              >
                {t("transactions.resetAllFilters")}
              </button>
              <button
                type="button"
                className="transfers-modal-close"
                onClick={closeTransfersModal}
                aria-label={t("transactions.closeModalAria")}
              >
                ×
              </button>
            </div>
          </div>
        </div>
        <div className="transfers-table-wrap">
          {activeFilterChips.length ? (
            <div className="transactions-active-filters" role="status">
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="transactions-active-filter-chip"
                  onClick={chip.onClear}
                  title={t("transactions.clearFilterTitle")}
                >
                  {chip.label} ×
                </button>
              ))}
            </div>
          ) : null}
          <div className="transfers-table-scroll">
            <table className="transfers-table">
              <thead>
                <tr>
                  <th className="transactions-th-filterable" ref={dirFilterRef}>
                    <div className="transactions-th-content">
                      <span>{t("transactions.colDir")}</span>
                      <button
                        type="button"
                        className={`transactions-th-filter-btn ${activeTransactionFilter === "dir" ? "is-active" : ""} ${hasDirFilter ? "has-value" : ""}`}
                        onClick={() =>
                          setActiveTransactionFilter((current) =>
                            current === "dir" ? null : "dir",
                          )
                        }
                        aria-label={t("transactions.filterDirAria")}
                        title={t("transactions.filterDirTitle")}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path
                            d="M2 3h12l-4.5 5v4l-3-1.8V8z"
                            fill="currentColor"
                          />
                        </svg>
                      </button>
                    </div>
                    {activeTransactionFilter === "dir" && (
                      <div className="transactions-th-popover transactions-th-popover-dir">
                        <button
                          type="button"
                          className={`transactions-filter-chip ${transactionDirFilter === "all" ? "is-active" : ""}`}
                          onClick={() => setTransactionDirFilter("all")}
                        >
                          {t("transactions.typeAll")}
                        </button>
                        <button
                          type="button"
                          className={`transactions-filter-chip ${transactionDirFilter === "from" ? "is-active" : ""}`}
                          onClick={() => setTransactionDirFilter("from")}
                        >
                          {t("transactions.dirFrom")}
                        </button>
                        <button
                          type="button"
                          className={`transactions-filter-chip ${transactionDirFilter === "to" ? "is-active" : ""}`}
                          onClick={() => setTransactionDirFilter("to")}
                        >
                          {t("transactions.dirTo")}
                        </button>
                      </div>
                    )}
                  </th>
                  <th
                    className="transactions-th-filterable"
                    ref={counterpartyFilterRef}
                  >
                    <div className="transactions-th-content">
                      <span>{t("transactions.colCounterparty")}</span>
                      <button
                        type="button"
                        className={`transactions-th-filter-btn ${activeTransactionFilter === "counterparty" ? "is-active" : ""} ${hasCounterpartyFilter ? "has-value" : ""}`}
                        onClick={() =>
                          setActiveTransactionFilter((current) =>
                            current === "counterparty" ? null : "counterparty",
                          )
                        }
                        aria-label={t("transactions.filterCounterpartyAria")}
                        title={t("transactions.filterCounterpartyTitle")}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path
                            d="M2 3h12l-4.5 5v4l-3-1.8V8z"
                            fill="currentColor"
                          />
                        </svg>
                      </button>
                    </div>
                    {activeTransactionFilter === "counterparty" && (
                      <div className="transactions-th-popover transactions-th-popover-counterparty">
                        <label className="transactions-filter-field">
                          <span>{t("transactions.addressOrName")}</span>
                          <input
                            type="text"
                            value={transactionCounterpartyFilter}
                            onChange={(event) =>
                              setTransactionCounterpartyFilter(
                                event.target.value,
                              )
                            }
                            placeholder={t("transactions.counterpartyPlaceholder")}
                          />
                        </label>
                        <button
                          type="button"
                          className="transactions-filter-reset"
                          onClick={() => setTransactionCounterpartyFilter("")}
                        >
                          {t("common.clear")}
                        </button>
                      </div>
                    )}
                  </th>
                  <th
                    className="transactions-th-filterable"
                    ref={timeFilterRef}
                  >
                    <div className="transactions-th-content">
                      <span>{t("transactions.colTime")}</span>
                      <button
                        type="button"
                        className={`transactions-th-sort-btn ${transactionSortBy === "time" ? "is-active" : ""}`}
                        onClick={() => handleTransactionSortToggle("time")}
                        aria-label={
                          transactionSortBy === "time" &&
                          transactionSortDirection === "asc"
                            ? t("transactions.sortTimeDesc")
                            : t("transactions.sortTimeAsc")
                        }
                        title={
                          transactionSortBy === "time" &&
                          transactionSortDirection === "asc"
                            ? t("transactions.sortTimeDesc")
                            : t("transactions.sortTimeAsc")
                        }
                      >
                        {transactionSortBy === "time"
                          ? transactionSortDirection === "asc"
                            ? "↑"
                            : "↓"
                          : "↕"}
                      </button>
                      <button
                        type="button"
                        className={`transactions-th-filter-btn ${activeTransactionFilter === "time" ? "is-active" : ""} ${hasTimeFilter ? "has-value" : ""}`}
                        onClick={() =>
                          setActiveTransactionFilter((current) =>
                            current === "time" ? null : "time",
                          )
                        }
                        aria-label={t("transactions.filterTimeAria")}
                        title={t("transactions.filterTimeTitle")}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path
                            d="M2 3h12l-4.5 5v4l-3-1.8V8z"
                            fill="currentColor"
                          />
                        </svg>
                      </button>
                    </div>
                    {activeTransactionFilter === "time" && (
                      <div className="transactions-th-popover">
                        <label className="transactions-filter-field">
                          <span>{t("transactions.beginTimeUtc")}</span>
                          <input
                            type="datetime-local"
                            value={transactionStartTime}
                            onChange={(event) =>
                              setTransactionStartTime(event.target.value)
                            }
                          />
                        </label>
                        <label className="transactions-filter-field">
                          <span>{t("transactions.endTimeUtc")}</span>
                          <input
                            type="datetime-local"
                            value={transactionEndTime}
                            onChange={(event) =>
                              setTransactionEndTime(event.target.value)
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="transactions-filter-reset"
                          onClick={() => {
                            setTransactionStartTime("");
                            setTransactionEndTime("");
                          }}
                        >
                          {t("transactions.resetTime")}
                        </button>
                      </div>
                    )}
                  </th>
                  <th>{t("transactions.colToken")}</th>
                  <th
                    className="transactions-th-filterable"
                    ref={amountFilterRef}
                  >
                    <div className="transactions-th-content">
                      <span>{t("transactions.colAmount")}</span>
                      <button
                        type="button"
                        className={`transactions-th-sort-btn ${transactionSortBy === "amount" ? "is-active" : ""}`}
                        onClick={() => handleTransactionSortToggle("amount")}
                        aria-label={
                          transactionSortBy === "amount" &&
                          transactionSortDirection === "asc"
                            ? t("transactions.sortAmountDesc")
                            : t("transactions.sortAmountAsc")
                        }
                        title={
                          transactionSortBy === "amount" &&
                          transactionSortDirection === "asc"
                            ? t("transactions.sortAmountDesc")
                            : t("transactions.sortAmountAsc")
                        }
                      >
                        {transactionSortBy === "amount"
                          ? transactionSortDirection === "asc"
                            ? "↑"
                            : "↓"
                          : "↕"}
                      </button>
                      <button
                        type="button"
                        className={`transactions-th-filter-btn ${activeTransactionFilter === "amount" ? "is-active" : ""} ${hasAmountFilter ? "has-value" : ""}`}
                        onClick={() =>
                          setActiveTransactionFilter((current) =>
                            current === "amount" ? null : "amount",
                          )
                        }
                        aria-label={t("transactions.filterAmountAria")}
                        title={t("transactions.filterAmountTitle")}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path
                            d="M2 3h12l-4.5 5v4l-3-1.8V8z"
                            fill="currentColor"
                          />
                        </svg>
                      </button>
                    </div>
                    {activeTransactionFilter === "amount" && (
                      <div className="transactions-th-popover transactions-th-popover-amount">
                        <label className="transactions-filter-field transactions-filter-field-amount">
                          <span>{t("transactions.minAmount")}</span>
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={transactionMinAmount}
                            onChange={(event) =>
                              setTransactionMinAmount(event.target.value)
                            }
                            placeholder="0"
                          />
                        </label>
                        <label className="transactions-filter-field transactions-filter-field-amount">
                          <span>{t("transactions.maxAmount")}</span>
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={transactionMaxAmount}
                            onChange={(event) =>
                              setTransactionMaxAmount(event.target.value)
                            }
                            placeholder={t("transactions.noLimit")}
                          />
                        </label>
                        <button
                          type="button"
                          className="transactions-filter-reset"
                          onClick={() => {
                            setTransactionMinAmount("");
                            setTransactionMaxAmount("");
                          }}
                        >
                          {t("transactions.resetAmount")}
                        </button>
                      </div>
                    )}
                  </th>
                  <th className="transactions-th-filterable" ref={usdFilterRef}>
                    <div className="transactions-th-content">
                      <span>{t("transactions.colUsd")}</span>
                      <button
                        type="button"
                        className={`transactions-th-filter-btn ${activeTransactionFilter === "usd" ? "is-active" : ""} ${hasUsdFilter ? "has-value" : ""}`}
                        onClick={() =>
                          setActiveTransactionFilter((current) =>
                            current === "usd" ? null : "usd",
                          )
                        }
                        aria-label={t("transactions.filterUsdAria")}
                        title={t("transactions.filterUsdTitle")}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path
                            d="M2 3h12l-4.5 5v4l-3-1.8V8z"
                            fill="currentColor"
                          />
                        </svg>
                      </button>
                    </div>
                    {activeTransactionFilter === "usd" && (
                      <div className="transactions-th-popover transactions-th-popover-amount">
                        <label className="transactions-filter-field transactions-filter-field-amount">
                          <span>{t("transactions.minUsd")}</span>
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={transactionMinUsd}
                            onChange={(event) =>
                              setTransactionMinUsd(event.target.value)
                            }
                            placeholder="0"
                          />
                        </label>
                        <label className="transactions-filter-field transactions-filter-field-amount">
                          <span>{t("transactions.maxUsd")}</span>
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={transactionMaxUsd}
                            onChange={(event) =>
                              setTransactionMaxUsd(event.target.value)
                            }
                            placeholder={t("transactions.noLimit")}
                          />
                        </label>
                        <button
                          type="button"
                          className="transactions-filter-reset"
                          onClick={() => {
                            setTransactionMinUsd("");
                            setTransactionMaxUsd("");
                          }}
                        >
                          {t("transactions.resetUsd")}
                        </button>
                      </div>
                    )}
                  </th>
                  <th>{t("transactions.colTxHash")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.length ? (
                  pagedTransactions.map((transfer, rowIndex) => {
                    const kindBadge = formatEventKindBadge(
                      transfer.eventKind,
                      t,
                    );
                    const targetCounterparty =
                      transfer.counterpartAddress || transfer.counterpartAddr;
                    const localizedDirection =
                      transfer.direction === "From"
                        ? t("transactions.dirFrom")
                        : transfer.direction === "To"
                          ? t("transactions.dirTo")
                          : transfer.direction;
                    return (
                      <tr
                        key={transfer.id}
                        className="transactions-row"
                        style={{ "--tx-row-index": Math.min(rowIndex, 10) }}
                      >
                        <td
                          data-label={t("transactions.colDir")}
                          className={`transfer-dir ${transfer.direction === "From" ? "from" : "to"}`}
                        >
                          <span className="transfer-dir-wrap">
                            <span>{localizedDirection}</span>
                            <span
                              className={`transfer-kind-badge ${kindBadge.className}`}
                            >
                              {kindBadge.label}
                            </span>
                          </span>
                        </td>
                        <td data-label={t("transactions.colCounterparty")}>
                          <div className="transfer-counterparty-row">
                            <div
                              className="transfer-counterparty"
                              translate="no"
                            >
                              {transfer.counterpartLabel}
                            </div>
                            {nodeById.has(targetCounterparty) && (
                              <button
                                type="button"
                                className="transfer-action transfer-action-focus"
                                onClick={() => {
                                  const targetNode =
                                    nodeById.get(targetCounterparty);
                                  closeTransfersModal();
                                  if (onFocusNode && targetNode) {
                                    onFocusNode(targetNode);
                                  } else {
                                    setSelectedNode(targetNode);
                                  }
                                }}
                                aria-label={t("transactions.focusNodeAria")}
                                title={t("transactions.focusNodeTitle")}
                              >
                                ⊙
                              </button>
                            )}
                            <button
                              type="button"
                              className="transfer-action"
                              onClick={() =>
                                handleCopyAddress(targetCounterparty)
                              }
                              aria-label={t("transactions.copyCounterpartAria")}
                              title={t("transactions.copyCounterpartTitle")}
                            >
                              {copiedAddress === targetCounterparty
                                ? t("common.copied")
                                : t("common.copy")}
                            </button>
                            <a
                              className="transfer-action"
                              href={`${explorerBase}${encodeURIComponent(targetCounterparty)}`}
                              target="_blank"
                              rel="noreferrer noopener"
                              aria-label={t("common.openAddressExplorer")}
                              title={t("common.openAddressExplorer")}
                            >
                              ↗
                            </a>
                          </div>
                        </td>
                        <td data-label={t("transactions.colTime")} translate="no">
                          {transfer.timeUtc}
                        </td>
                        <td data-label={t("transactions.colToken")} translate="no">
                          {transfer.token}
                        </td>
                        <td data-label={t("transactions.colAmount")}>
                          <span translate="no">
                            {fmtTokenAmount(transfer.amount)}
                          </span>
                        </td>
                        <td data-label={t("transactions.colUsd")}>
                          <span translate="no">
                            {fmtUsdAmount(transfer.usd)}
                          </span>
                        </td>
                        <td data-label={t("transactions.colTxHash")}>
                          <div
                            className="transfer-hash-cell"
                            title={transfer.transactionHash}
                          >
                            <span className="transfer-hash" translate="no">
                              {transfer.transactionHash}
                            </span>
                            <button
                              type="button"
                              className="transfer-action"
                              onClick={() =>
                                handleCopyTransactionHash(
                                  transfer.transactionHash,
                                )
                              }
                              aria-label={t("transactions.copyTxHashAria")}
                              title={t("transactions.copyTxHashTitle")}
                            >
                              {copiedTxHash === transfer.transactionHash
                                ? t("common.copied")
                                : t("common.copy")}
                            </button>
                            <a
                              className="transfer-action"
                              href={`${txExplorerBase}${encodeURIComponent(transfer.transactionHash)}`}
                              target="_blank"
                              rel="noreferrer noopener"
                              aria-label={t("common.openTxExplorer")}
                              title={t("common.openTxExplorer")}
                            >
                              ↗
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="transfers-empty">
                      <div className="transfers-empty-inner">
                        <svg
                          className="transfers-empty-icon"
                          viewBox="0 0 40 40"
                          aria-hidden="true"
                          fill="none"
                        >
                          <circle
                            cx="20"
                            cy="20"
                            r="18"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeDasharray="4 3"
                            opacity="0.4"
                          />
                          <path
                            d="M14 20h12M20 14v12"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            opacity="0.3"
                          />
                        </svg>
                        <strong>{t("transactions.emptyTitle")}</strong>
                        <span>{t("transactions.emptyHint")}</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        {transactionPageCount > 1 && (
          <div className="transfers-pagination">
            <button
              type="button"
              className="transfers-pagination-btn"
              onClick={() => setTransactionPage((p) => Math.max(0, p - 1))}
              disabled={transactionPage === 0}
            >
              {t("transactions.prevPage")}
            </button>
            <span className="transfers-pagination-info">
              {t("transactions.pageInfo", {
                page: transactionPage + 1,
                pages: transactionPageCount,
                total: totalTransactionCount.toLocaleString(),
              })}
            </span>
            <button
              type="button"
              className="transfers-pagination-btn"
              onClick={() =>
                setTransactionPage((p) =>
                  Math.min(transactionPageCount - 1, p + 1),
                )
              }
              disabled={transactionPage >= transactionPageCount - 1}
            >
              {t("transactions.nextPage")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default React.memo(TransactionsModal);
