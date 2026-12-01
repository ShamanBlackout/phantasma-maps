const INVESTIGATION_ITEMS = [
  {
    key: "inspectWhale",
    label: "Click any whale bubble to inspect its share",
  },
  {
    key: "exploreNetwork",
    label: "Explore wallet connections or trace a path",
  },
  {
    key: "personalizeOrCompare",
    label: "Star a wallet, save a nickname, or compare tokens",
  },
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
      aria-label="Quick investigations"
    >
      <div className="stats-card-head">
        <div>
          <div className="stats-card-kicker">Quick investigations</div>
          <div className="stats-card-summary">
            {completedCount === INVESTIGATION_ITEMS.length
              ? "All core workflows explored"
              : `${completedCount}/${INVESTIGATION_ITEMS.length} completed`}
          </div>
        </div>
        <button
          type="button"
          className="stats-watchlist-remove"
          onClick={onDismiss}
          aria-label="Dismiss quick investigations"
          title="Dismiss"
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
                <span>{item.label}</span>
              </span>
              {!isDone && tryHandlerByKey[item.key] ? (
                <button
                  type="button"
                  className="stats-investigations-try"
                  onClick={tryHandlerByKey[item.key]}
                >
                  Try
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
