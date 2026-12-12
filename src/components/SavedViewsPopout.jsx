import { useI18n } from "../i18n/I18nContext";

export default function SavedViewsPopout({
  applySavedView,
  removeSavedView,
  saveCurrentView,
  savedViewName,
  savedViews,
  savedViewsPopoutRef,
  setIsSavedViewsOpen,
  setSavedViewName,
}) {
  const { t } = useI18n();
  return (
    <div
      ref={savedViewsPopoutRef}
      className="app-shell-popout app-shell-views-popout"
      role="dialog"
      aria-modal="false"
      aria-labelledby="saved-views-heading"
    >
      <div className="app-shell-popout-head">
        <strong id="saved-views-heading">
          {t("popouts.savedViewsHeading")}
        </strong>
        <button
          type="button"
          aria-label={t("popouts.closeSavedViewsAria")}
          onClick={() => setIsSavedViewsOpen(false)}
        >
          {t("common.close")}
        </button>
      </div>
      <div className="app-shell-views-create-row">
        <input
          type="text"
          value={savedViewName}
          onChange={(event) => setSavedViewName(event.target.value)}
          placeholder={t("popouts.nameThisView")}
        />
        <button type="button" onClick={saveCurrentView}>
          {t("common.save")}
        </button>
      </div>
      <div className="app-shell-views-list">
        {savedViews.length ? (
          savedViews.map((view) => (
            <div key={view.id} className="app-shell-view-row">
              <button type="button" onClick={() => applySavedView(view)}>
                {view.name}
              </button>
              <button
                type="button"
                onClick={() => removeSavedView(view.id)}
                className="app-shell-view-delete"
                aria-label={t("popouts.deleteSavedViewAria")}
              >
                ✕
              </button>
            </div>
          ))
        ) : (
          <div className="app-shell-empty-copy">{t("popouts.noSavedViews")}</div>
        )}
      </div>
    </div>
  );
}
