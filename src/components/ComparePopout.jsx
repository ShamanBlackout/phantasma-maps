import { getSnapshotWalletCount } from "../graph/tokenSnapshots";
import TokenIcon from "./TokenIcon";
import { useI18n } from "../i18n/I18nContext";

export default function ComparePopout({
  activeTokenInfo,
  availableTokenSymbols,
  tokenIconSet = null,
  comparePopoutRef,
  compareSnapshot,
  compareSnapshotStatus,
  compareTokenSymbol,
  currentSnapshotStatus,
  currentTokenSnapshot,
  selectedTokenSymbol,
  setCompareTokenSymbol,
  setIsCompareModeOpen,
  showFeatureTip = false,
  onDismissFeatureTip,
}) {
  const { t } = useI18n();
  return (
    <div
      ref={comparePopoutRef}
      className="app-shell-popout app-shell-compare-popout"
      role="dialog"
      aria-modal="false"
      aria-labelledby="compare-heading"
    >
      <div className="app-shell-popout-head">
        <strong id="compare-heading">{t("popouts.compareHeading")}</strong>
        <button
          type="button"
          aria-label={t("popouts.closeCompareAria")}
          onClick={() => setIsCompareModeOpen(false)}
        >
          {t("common.close")}
        </button>
      </div>
      {showFeatureTip ? (
        <div className="feature-tip-banner" role="note">
          <span>{t("popouts.compareTip")}</span>
          <button
            type="button"
            className="feature-tip-dismiss"
            onClick={onDismissFeatureTip}
            aria-label={t("popouts.dismissCompareTipAria")}
          >
            {t("common.gotIt")}
          </button>
        </div>
      ) : null}
      <label className="app-shell-compare-picker">
        <span>{t("popouts.compareAgainst")}</span>
        <select
          value={compareTokenSymbol}
          onChange={(event) => setCompareTokenSymbol(event.target.value)}
        >
          <option value="">{t("popouts.selectToken")}</option>
          {availableTokenSymbols
            .filter((token) => token !== selectedTokenSymbol)
            .map((token) => (
              <option key={token} value={token}>
                {token}
              </option>
            ))}
        </select>
      </label>
      <div className="app-shell-compare-grid">
        <div>
          <div className="app-shell-compare-kicker">{t("popouts.current")}</div>
          <div className="app-shell-compare-token-head">
            <TokenIcon
              symbol={currentTokenSnapshot?.token || selectedTokenSymbol}
              iconUrl={activeTokenInfo?.iconUrl}
              hasOnChainIcon={Boolean(
                tokenIconSet?.has(
                  currentTokenSnapshot?.token || selectedTokenSymbol,
                ),
              )}
              size={18}
            />
            <strong translate="no">
              {currentTokenSnapshot?.token || selectedTokenSymbol}
            </strong>
          </div>
          {currentSnapshotStatus ? <p>{currentSnapshotStatus}</p> : null}
          <p>
            {t("popouts.walletsMetric", {
              count: Number(
                activeTokenInfo?.globalHolderCount ??
                  getSnapshotWalletCount(currentTokenSnapshot),
              ).toLocaleString(),
            })}
          </p>
          <p>
            {t("popouts.top10Metric", {
              pct: Number(currentTokenSnapshot?.top10 || 0).toFixed(1),
            })}
          </p>
          <p>
            {t("popouts.topWalletMetric", {
              label: currentTokenSnapshot?.topWalletLabel || t("common.na"),
              pct: Number(currentTokenSnapshot?.topWalletShare || 0).toFixed(2),
            })}
          </p>
        </div>
        <div>
          <div className="app-shell-compare-kicker">{t("popouts.selected")}</div>
          <div className="app-shell-compare-token-head">
            {compareSnapshot?.token ? (
              <TokenIcon
                symbol={compareSnapshot.token}
                hasOnChainIcon={Boolean(
                  tokenIconSet?.has(compareSnapshot.token),
                )}
                size={18}
              />
            ) : null}
            <strong translate="no">{compareSnapshot?.token || t("common.na")}</strong>
          </div>
          {compareSnapshotStatus ? <p>{compareSnapshotStatus}</p> : null}
          <p>
            {t("popouts.walletsMetric", {
              count: getSnapshotWalletCount(compareSnapshot).toLocaleString(),
            })}
          </p>
          <p>
            {t("popouts.top10Metric", {
              pct: Number(compareSnapshot?.top10 || 0).toFixed(1),
            })}
          </p>
          <p>
            {t("popouts.topWalletMetric", {
              label: compareSnapshot?.topWalletLabel || t("common.na"),
              pct: Number(compareSnapshot?.topWalletShare || 0).toFixed(2),
            })}
          </p>
        </div>
      </div>
    </div>
  );
}
