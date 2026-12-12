import { fmtSharePct, fmtTokenAmount } from "../lib/format";
import { useI18n } from "../i18n/I18nContext";

export default function MobileInspectSheet({
  activeTokenInfo,
  currentSupplyBase,
  handleShowNodeConnections,
  resolvedSelectedNode,
  setIsMobileInspectOpen,
  setIsTransfersModalOpen,
}) {
  const { t } = useI18n();
  return (
    <div
      className="mobile-inspect-sheet"
      role="dialog"
      aria-modal="false"
      aria-labelledby="mobile-inspect-heading"
    >
      <div className="mobile-inspect-head">
        <strong id="mobile-inspect-heading" translate="no">
          {resolvedSelectedNode.label}
        </strong>
        <button
          type="button"
          aria-label={t("selected.mobileInspectCloseAria")}
          onClick={() => setIsMobileInspectOpen(false)}
        >
          {t("common.close")}
        </button>
      </div>
      <p translate="no">{resolvedSelectedNode.shortAddr}</p>
      <p>
        {t("selected.share")}:{" "}
        {fmtSharePct(
          resolvedSelectedNode.value,
          currentSupplyBase,
          resolvedSelectedNode.pct,
        )}
      </p>
      <p>
        {t("selected.amount")}:{" "}
        <span translate="no">
          {fmtTokenAmount(resolvedSelectedNode.value)} {activeTokenInfo.name}
        </span>
      </p>
      <div className="mobile-inspect-actions">
        <button
          type="button"
          onClick={() =>
            handleShowNodeConnections(resolvedSelectedNode.id)
          }
        >
          {t("selected.showConnections")}
        </button>
        <button
          type="button"
          onClick={() => {
            setIsTransfersModalOpen(true);
            setIsMobileInspectOpen(false);
          }}
        >
          {t("selected.transactions")}
        </button>
      </div>
    </div>
  );
}
