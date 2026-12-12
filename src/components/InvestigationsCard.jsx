import { useI18n } from "../i18n/I18nContext";

const INVESTIGATION_ITEMS = [
  { key: "inspectWhale", labelKey: "stats.invInspectWhale" },
  { key: "exploreNetwork", labelKey: "stats.invExploreNetwork" },
  { key: "personalizeOrCompare", labelKey: "stats.invPersonalizeOrCompare" },
];

/**
 * Optional quick-investigation checklist leveraging the Zeigarnik effect
 * to introduce core analytical workflows in bite-sized goals.
 */
export default function InvestigationsCard({
  investigations,
  onDismiss,
  onTryInspectWhale,
  onTryTracePath,
  onTryCompare,
}) {
  const { t } = useI18n();
  if (!investigations || investigations.dismissed) {
    return null;
  }

  const completedCount = INVESTIGATION_ITEMS.filter(
    (item) => Boolean(investigations[item.key]),
  ).length;

  const tryHandlerByKey = {
    inspectWhale: onTryInspectWhale,
    exploreNetwork: onTryTracePath,
    personalizeOrCompare: onTryCompare,
  };

  return (
    <div
      className="stats-card stats-investigations-card"
      aria-label={t("stats.quickInvestigations")}
    >
      <div className="stats-card-head">
        <div>
          <div className="stats-card-kicker">
            {t("stats.quickInvestigations")}
          </div>
          <div className="stats-card-summary">
            {completedCount === INVESTIGATION_ITEMS.length
              ? t("stats.allWorkflowsExplored")
              : t("stats.completedCount", {
                  done: completedCount,
                  total: INVESTIGATION_ITEMS.length,
                })}
          </div>
        </div>
        <button
          type="button"
          className="stats-watchlist-remove"
          onClick={onDismiss}
          aria-label={t("stats.dismissQuickInvestigations")}
          title={t("stats.dismiss")}
        >
          ✕
        </button>
      </div>
      <div className="stats-investigations-list">
        {INVESTIGATION_ITEMS.map((item) => {
          const isDone = Boolean(investigations[item.key]);
          return (
            <div
              key={item.key}
              className={`stats-investigations-item ${isDone ? "is-done" : ""}`}
            >
              <span className="stats-investigations-label">
                <span aria-hidden="true">{isDone ? "✓" : "○"}</span>
                <span>{t(item.labelKey)}</span>
              </span>
              {!isDone && tryHandlerByKey[item.key] ? (
                <button
                  type="button"
                  className="stats-investigations-try"
                  onClick={tryHandlerByKey[item.key]}
                >
                  {t("stats.tryBtn")}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
