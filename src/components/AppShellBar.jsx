import { useEffect, useLayoutEffect, useRef, useState } from "react";
import TokenIcon from "./TokenIcon";

export default function AppShellBar({
  activeLegendLabel,
  activeTokenIconUrl,
  activeTutorialTarget,
  activeViewLabel,
  availableTokenSymbols = [],
  tokenIconSet = null,
  canEnhanceTopLevelGraph,
  commandButtonRef,
  commandPaletteButtonLabel,
  compareButtonRef,
  analyticsButtonRef,
  diagnosticsButtonRef,
  exportPresetsButtonRef,
  isAnalyticsOpen = false,
  onOpenAnalytics,
  onPrefetchAnalytics,
  onPrefetchTrace,
  isDiagnosticsOpen = false,
  isExportPresetsOpen = false,
  isGraphEnrichmentEnabled,
  isGraphEnrichmentLoading,
  isMobileViewport,
  isTraceToolOpen,
  onOpenTokenPicker,
  onSelectTokenSymbol,
  renderedGraphLinks,
  renderedGraphNodes,
  savedViewsButtonRef,
  selectedTokenSymbol,
  setConnectionMinAmount,
  setConnectionsGraphContext,
  setIsCommandPaletteOpen,
  setIsCompareModeOpen,
  setIsConnectionsView,
  setIsDiagnosticsOpen,
  setIsExportPresetsOpen,
  setIsGraphEnrichmentEnabled,
  setIsSavedViewsOpen,
  setIsTraceToolOpen,
  setSearchedRootAddress,
  shellStatusLabel,
  traceToggleButtonRef,
}) {
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [moreMenuPosition, setMoreMenuPosition] = useState({
    top: 108,
    right: 14,
  });
  const moreButtonRef = useRef(null);
  const moreMenuRef = useRef(null);
  const shellBarRef = useRef(null);

  const quickTokens = (Array.isArray(availableTokenSymbols)
    ? availableTokenSymbols
    : []
  )
    .filter((token) => token && token !== selectedTokenSymbol)
    .slice(0, 3);

  const compactSummaryTitle = [
    activeViewLabel,
    `${renderedGraphNodes.length.toLocaleString()} wallets / ${renderedGraphLinks.length.toLocaleString()} links`,
    activeLegendLabel ? `Legend: ${activeLegendLabel}` : null,
    shellStatusLabel || null,
  ]
    .filter(Boolean)
    .join(" · ");

  useLayoutEffect(() => {
    if (!isMoreMenuOpen) return;
    const triggerEl = moreButtonRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setMoreMenuPosition({ top: 108, right: 14 });
      return;
    }

    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : 1024;
    const viewportHeight =
      typeof window !== "undefined" ? window.innerHeight : 768;
    const rightOffset = Math.max(8, Math.round(viewportWidth - rect.right));
    const maxRight = Math.max(8, viewportWidth - 188);
    const clampedTop = Math.max(
      8,
      Math.min(Math.round(rect.bottom + 6), Math.max(8, viewportHeight - 140)),
    );

    setMoreMenuPosition({
      top: clampedTop,
      right: Math.min(rightOffset, maxRight),
    });
  }, [isMoreMenuOpen]);

  useEffect(() => {
    if (!isMoreMenuOpen) return undefined;

    function handlePointerDown(event) {
      const target = event.target;
      if (
        moreMenuRef.current?.contains(target) ||
        moreButtonRef.current?.contains(target)
      ) {
        return;
      }
      setIsMoreMenuOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsMoreMenuOpen(false);
        moreButtonRef.current?.focus();
      }
    }

    function handleDismissScrollOrResize() {
      setIsMoreMenuOpen(false);
    }

    const barEl = shellBarRef.current;
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleDismissScrollOrResize);
    barEl?.addEventListener("scroll", handleDismissScrollOrResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleDismissScrollOrResize);
      barEl?.removeEventListener("scroll", handleDismissScrollOrResize);
    };
  }, [isMoreMenuOpen]);

  return (
    <>
      <div className="app-shell-bar" ref={shellBarRef} aria-live="polite">
      <div className="app-shell-bar-primary">
        <button
          type="button"
          className="app-shell-pill app-shell-token-trigger"
          onClick={() => onOpenTokenPicker?.()}
          aria-label={`Switch tracked token (${selectedTokenSymbol})`}
          title="Switch tracked token"
        >
          <TokenIcon
            symbol={selectedTokenSymbol}
            iconUrl={activeTokenIconUrl}
            hasOnChainIcon={Boolean(tokenIconSet?.has(selectedTokenSymbol))}
            size={15}
          />
          <span>{selectedTokenSymbol}</span>
          <span className="app-shell-token-caret" aria-hidden="true">
            ▾
          </span>
        </button>
        {quickTokens.length ? (
          <div
            className="app-shell-quick-tokens"
            role="group"
            aria-label="Quick switch tokens"
          >
            {quickTokens.map((token) => (
              <button
                key={token}
                type="button"
                className="app-shell-quick-token-chip"
                onClick={() => onSelectTokenSymbol?.(token)}
                title={`Switch to ${token}`}
              >
                <TokenIcon
                  symbol={token}
                  hasOnChainIcon={Boolean(tokenIconSet?.has(token))}
                  size={13}
                />
                <span>{token}</span>
              </button>
            ))}
          </div>
        ) : null}
        <span
          className="app-shell-compact-count"
          title={compactSummaryTitle}
          aria-label={`${renderedGraphNodes.length.toLocaleString()} wallets and ${renderedGraphLinks.length.toLocaleString()} links visible`}
        >
          {renderedGraphNodes.length.toLocaleString()}w ·{" "}
          {renderedGraphLinks.length.toLocaleString()}l
        </span>
      </div>
      <div className="app-shell-bar-secondary">
        <button
          type="button"
          ref={commandButtonRef}
          className={`app-shell-action-btn ${activeTutorialTarget === "command" ? "tutorial-highlight" : ""}`}
          onClick={() => setIsCommandPaletteOpen(true)}
          aria-label={
            isMobileViewport ? "Open actions menu" : "Open command palette"
          }
          title={
            isMobileViewport
              ? "Open actions menu"
              : "Open command palette (Ctrl+K)"
          }
        >
          {commandPaletteButtonLabel}
        </button>
        <button
          type="button"
          ref={savedViewsButtonRef}
          className={`app-shell-action-btn ${activeTutorialTarget === "views" ? "tutorial-highlight" : ""}`}
          onClick={() => setIsSavedViewsOpen((open) => !open)}
          aria-label="Open saved views"
          title="Save or load a named graph view"
        >
          Views
        </button>
        <button
          type="button"
          ref={traceToggleButtonRef}
          className={`app-shell-action-btn ${activeTutorialTarget === "trace" ? "tutorial-highlight" : ""}`}
          onClick={() =>
            setIsTraceToolOpen((open) => {
              const willOpen = !open;
              if (willOpen) {
                setSearchedRootAddress("");
                setIsConnectionsView(false);
                setConnectionsGraphContext(null);
                setConnectionMinAmount("");
              }
              return willOpen;
            })
          }
          onPointerEnter={() => onPrefetchTrace?.()}
          onFocus={() => onPrefetchTrace?.()}
          aria-expanded={isTraceToolOpen}
          aria-controls="map-trace-tool"
          aria-label={
            isTraceToolOpen ? "Hide trace path tool" : "Open trace path tool"
          }
          title={
            isTraceToolOpen ? "Hide trace path tool" : "Open trace path tool"
          }
        >
          {isTraceToolOpen ? "Hide Trace" : "Trace Path"}
        </button>
        <button
          type="button"
          ref={compareButtonRef}
          className={`app-shell-action-btn ${activeTutorialTarget === "compare" ? "tutorial-highlight" : ""}`}
          onClick={() => setIsCompareModeOpen((open) => !open)}
          aria-label="Open compare mode"
          title="Compare this token snapshot with another token"
        >
          Compare
        </button>
        <button
          type="button"
          ref={analyticsButtonRef}
          className={`app-shell-action-btn ${isAnalyticsOpen ? "is-active" : ""}`}
          onClick={() => onOpenAnalytics?.()}
          onPointerEnter={() => onPrefetchAnalytics?.()}
          onFocus={() => onPrefetchAnalytics?.()}
          aria-label="Open token analytics"
          aria-pressed={isAnalyticsOpen}
          title="Open token health, DEX buy/sell & exchange flow analytics"
        >
          Analytics
        </button>
        <button
          type="button"
          ref={moreButtonRef}
          className={`app-shell-action-btn app-shell-action-btn-utility app-shell-more-trigger ${isMoreMenuOpen || isDiagnosticsOpen || isExportPresetsOpen ? "is-active" : ""} ${activeTutorialTarget === "diagnostics" ? "tutorial-highlight" : ""}`}
          onClick={() => setIsMoreMenuOpen((open) => !open)}
          aria-label="More tools"
          aria-haspopup="true"
          aria-expanded={isMoreMenuOpen}
          title="Enhance graph, exports, and diagnostics"
        >
          <span>More</span>
          <span className="app-shell-more-caret" aria-hidden="true">
            ▾
          </span>
        </button>
      </div>
      </div>
      {isMoreMenuOpen ? (
        <div
          ref={moreMenuRef}
          className="app-shell-more-menu"
          role="group"
          aria-label="More map tools"
          style={{
            top: `${moreMenuPosition.top}px`,
            right: `${moreMenuPosition.right}px`,
          }}
        >
          {canEnhanceTopLevelGraph ? (
            <button
              type="button"
              className={`app-shell-more-item ${isGraphEnrichmentEnabled ? "is-active" : ""}`}
              onClick={() => {
                setIsMoreMenuOpen(false);
                if (isGraphEnrichmentEnabled || isGraphEnrichmentLoading) {
                  return;
                }
                setIsGraphEnrichmentEnabled(true);
              }}
              disabled={isGraphEnrichmentEnabled || isGraphEnrichmentLoading}
              aria-label={
                isGraphEnrichmentLoading
                  ? "Enhancing graph with top holder network"
                  : isGraphEnrichmentEnabled
                    ? "Graph enrichment enabled"
                    : "Enhance graph with top holder network"
              }
              title={
                isGraphEnrichmentLoading
                  ? "Enhancing graph with top holder network"
                  : isGraphEnrichmentEnabled
                    ? "Graph enrichment enabled"
                    : "Load top holder network enrichment"
              }
            >
              {isGraphEnrichmentLoading
                ? "Enhancing..."
                : isGraphEnrichmentEnabled
                  ? "Enhanced"
                  : "Enhance Graph"}
            </button>
          ) : null}
          <button
            type="button"
            ref={exportPresetsButtonRef}
            className={`app-shell-more-item ${isExportPresetsOpen ? "is-active" : ""}`}
            onClick={() => {
              setIsMoreMenuOpen(false);
              setIsExportPresetsOpen((open) => !open);
            }}
            aria-label="Open export presets"
            title="Export common reporting presets"
          >
            Exports
          </button>
          <button
            type="button"
            ref={diagnosticsButtonRef}
            className={`app-shell-more-item ${isDiagnosticsOpen ? "is-active" : ""} ${activeTutorialTarget === "diagnostics" ? "tutorial-highlight" : ""}`}
            onClick={() => {
              setIsMoreMenuOpen(false);
              setIsDiagnosticsOpen((open) => !open);
            }}
            aria-label="Open diagnostics panel"
            title="Show source and sync diagnostics details"
          >
            Diagnostics
          </button>
        </div>
      ) : null}
    </>
  );
}
