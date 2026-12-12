import { useI18n } from "../i18n/I18nContext";

export default function DiagnosticsPopout({
  diagnosticsDetails,
  diagnosticsPopoutRef,
  setIsDiagnosticsOpen,
}) {
  const { t } = useI18n();
  const syncLagLabel = Number.isFinite(diagnosticsDetails.syncLag)
    ? t("common.blocksCount", { count: diagnosticsDetails.syncLag })
    : t("common.waiting");

  return (
    <div
      ref={diagnosticsPopoutRef}
      className="app-shell-popout app-shell-diagnostics-popout"
      role="dialog"
      aria-modal="false"
      aria-labelledby="diagnostics-heading"
    >
      <div className="app-shell-popout-head">
        <strong id="diagnostics-heading">
          {t("popouts.diagnosticsHeading")}
        </strong>
        <button
          type="button"
          aria-label={t("popouts.closeDiagnosticsAria")}
          onClick={() => setIsDiagnosticsOpen(false)}
        >
          {t("common.close")}
        </button>
      </div>
      <div className="app-shell-diagnostics-list">
        <p>{t("popouts.apiHealth", { val: diagnosticsDetails.apiHealth })}</p>
        <p>{t("popouts.source", { val: diagnosticsDetails.source })}</p>
        <p>{t("popouts.syncLag", { val: syncLagLabel })}</p>
        <p>{t("popouts.mapStatus", { val: diagnosticsDetails.mapStatus })}</p>
        <p>
          {t("popouts.lastErrSource", {
            val: diagnosticsDetails.lastApiErrorSource,
          })}
        </p>
        <p>
          {t("popouts.lastErrCode", {
            val: diagnosticsDetails.lastApiErrorCode,
          })}
        </p>
        <p>
          {t("popouts.lastErrStatus", {
            val: diagnosticsDetails.lastApiErrorStatus,
          })}
        </p>
        <p>
          {t("popouts.lastErrReqId", {
            val: diagnosticsDetails.lastApiErrorRequestId,
          })}
        </p>
        <p>
          {t("popouts.lastErrMsg", {
            val: diagnosticsDetails.lastApiErrorMessage,
          })}
        </p>
        <p>
          {t("popouts.lastErrAt", { val: diagnosticsDetails.lastApiErrorAt })}
        </p>
        <p>
          {t("popouts.indexerUpdate", {
            val: diagnosticsDetails.indexerUpdated,
          })}
        </p>
        <p>
          {t("popouts.marketUpdate", { val: diagnosticsDetails.marketUpdated })}
        </p>
      </div>
    </div>
  );
}
