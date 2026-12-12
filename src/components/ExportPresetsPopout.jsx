import { useI18n } from "../i18n/I18nContext";

export default function ExportPresetsPopout({
  exportFilteredTransactionsPreset,
  exportPresetsPopoutRef,
  exportSnapshotCardPreset,
  exportTopHoldersPreset,
  exportVisibleGraphPreset,
  setIsExportPresetsOpen,
}) {
  const { t } = useI18n();
  return (
    <div
      ref={exportPresetsPopoutRef}
      className="app-shell-popout app-shell-export-popout"
      role="dialog"
      aria-modal="false"
      aria-labelledby="export-presets-heading"
    >
      <div className="app-shell-popout-head">
        <strong id="export-presets-heading">
          {t("popouts.exportPresetsHeading")}
        </strong>
        <button
          type="button"
          aria-label={t("popouts.closeExportPresetsAria")}
          onClick={() => setIsExportPresetsOpen(false)}
        >
          {t("common.close")}
        </button>
      </div>
      <div className="app-shell-export-actions">
        <button type="button" onClick={exportSnapshotCardPreset}>
          {t("popouts.shareSnapshotPng")}
        </button>
        <button type="button" onClick={exportVisibleGraphPreset}>
          {t("popouts.visibleGraphJson")}
        </button>
        <button type="button" onClick={exportTopHoldersPreset}>
          {t("popouts.topHoldersCsv")}
        </button>
        <button type="button" onClick={exportFilteredTransactionsPreset}>
          {t("popouts.filteredTxCsv")}
        </button>
      </div>
    </div>
  );
}
