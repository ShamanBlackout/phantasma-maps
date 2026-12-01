import { getSnapshotWalletCount } from "../graph/tokenSnapshots";
import TokenIcon from "./TokenIcon";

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
  return (
    <div
      ref={comparePopoutRef}
      className="app-shell-popout app-shell-compare-popout"
      role="dialog"
      aria-modal="false"
      aria-labelledby="compare-heading"
    >
      <div className="app-shell-popout-head">
        <strong id="compare-heading">Compare Snapshot</strong>
        <button
          type="button"
          aria-label="Close compare snapshot"
          onClick={() => setIsCompareModeOpen(false)}
        >
          Close
        </button>
      </div>
      {showFeatureTip ? (
        <div className="feature-tip-banner" role="note">
          <span>
            Tip: Compare Top 10 concentration and whale dominance side-by-side
            against another token on Phantasma.
          </span>
          <button
            type="button"
            className="feature-tip-dismiss"
            onClick={onDismissFeatureTip}
            aria-label="Dismiss compare tip"
          >
            Got it
          </button>
        </div>
      ) : null}
      <label className="app-shell-compare-picker">
        <span>Compare against</span>
        <select
          value={compareTokenSymbol}
          onChange={(event) => setCompareTokenSymbol(event.target.value)}
        >
          <option value="">Select token</option>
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
          <div className="app-shell-compare-kicker">Current</div>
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
            <strong>{currentTokenSnapshot?.token || selectedTokenSymbol}</strong>
          </div>
          {currentSnapshotStatus ? <p>{currentSnapshotStatus}</p> : null}
          <p>
            Wallets:{" "}
            {Number(
              activeTokenInfo?.globalHolderCount ??
                getSnapshotWalletCount(currentTokenSnapshot),
            ).toLocaleString()}
          </p>
          <p>
            Top 10: {Number(currentTokenSnapshot?.top10 || 0).toFixed(1)}%
          </p>
          <p>
            Top wallet: {currentTokenSnapshot?.topWalletLabel || "N/A"} (
            {Number(currentTokenSnapshot?.topWalletShare || 0).toFixed(2)}%)
          </p>
        </div>
        <div>
          <div className="app-shell-compare-kicker">Selected</div>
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
            <strong>{compareSnapshot?.token || "N/A"}</strong>
          </div>
          {compareSnapshotStatus ? <p>{compareSnapshotStatus}</p> : null}
          <p>
            Wallets:{" "}
            {getSnapshotWalletCount(compareSnapshot).toLocaleString()}
          </p>
          <p>Top 10: {Number(compareSnapshot?.top10 || 0).toFixed(1)}%</p>
          <p>
            Top wallet: {compareSnapshot?.topWalletLabel || "N/A"} (
            {Number(compareSnapshot?.topWalletShare || 0).toFixed(2)}%)
          </p>
        </div>
      </div>
    </div>
  );
}
