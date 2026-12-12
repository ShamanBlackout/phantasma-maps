import { useMemo } from "react";

export default function useCommandPaletteActions({
  bubbleMapActionsRef,
  clearActiveContext,
  exportVisibleGraphPreset,
  handleClearConnections,
  handleRetryGraphLoad,
  isFocusMode,
  setActiveHolderTypeFilter,
  setConnectionMinAmount,
  setConnectionsGraphContext,
  setIsCompareModeOpen,
  setIsConnectionsView,
  setIsDiagnosticsOpen,
  setIsFocusMode,
  setIsTraceToolOpen,
  setSearchedRootAddress,
  setLocale,
  supportedLocales = [],
  t,
}) {
  return useMemo(() => {
    const translate = typeof t === "function" ? t : () => null;
    const baseActions = [
      {
        id: "search-focus",
        label: translate("command.focusSearch") || "Focus search input",
        shortcut: "/",
        run: () => document.getElementById("header-search-input")?.focus(),
      },
      {
        id: "fit",
        label: translate("command.fitGraphToView") || "Fit graph to view",
        shortcut: "G",
        run: () => bubbleMapActionsRef.current?.fitToView?.(),
      },
      {
        id: "focus",
        label: isFocusMode
          ? translate("command.disableFocusMode") || "Disable Focus Mode"
          : translate("command.enableFocusMode") || "Enable Focus Mode",
        shortcut: "F",
        run: () => setIsFocusMode((current) => !current),
      },
      {
        id: "clear-context",
        label: translate("command.clearContext") || "Clear active context",
        shortcut: "Esc",
        run: clearActiveContext,
      },
      {
        id: "connections-clear",
        label: translate("command.clearConnections") || "Clear connections mode",
        run: handleClearConnections,
      },
      {
        id: "legend-clear",
        label: translate("command.clearLegend") || "Clear legend filter",
        run: () => setActiveHolderTypeFilter(""),
      },
      {
        id: "retry",
        label: translate("command.retryLoad") || "Retry graph load",
        run: handleRetryGraphLoad,
      },
      {
        id: "diagnostics",
        label: translate("command.openDiagnostics") || "Open diagnostics details",
        run: () => setIsDiagnosticsOpen(true),
      },
      {
        id: "trace",
        label: translate("command.openTraceTool") || "Open node-to-node trace tool",
        run: () => {
          setSearchedRootAddress("");
          setIsConnectionsView(false);
          setConnectionsGraphContext(null);
          setConnectionMinAmount("");
          setIsTraceToolOpen(true);
        },
      },
      {
        id: "compare",
        label: translate("command.openCompare") || "Open token compare mode",
        run: () => setIsCompareModeOpen(true),
      },
      {
        id: "export-graph",
        label: translate("command.exportGraph") || "Export visible graph preset",
        run: exportVisibleGraphPreset,
      },
    ];

    const languageActions = Array.isArray(supportedLocales)
      ? supportedLocales.map((loc) => ({
          id: `lang-${loc.code}`,
          label:
            translate("command.switchLanguageAction", {
              native: loc.nativeLabel,
            }) || `Language: ${loc.nativeLabel}`,
          run: () => setLocale?.(loc.code),
        }))
      : [];

    return [...baseActions, ...languageActions];
  }, [
    clearActiveContext,
    handleClearConnections,
    isFocusMode,
    setConnectionMinAmount,
    setConnectionsGraphContext,
    setIsFocusMode,
    setIsConnectionsView,
    setIsTraceToolOpen,
    setSearchedRootAddress,
    setActiveHolderTypeFilter,
    exportVisibleGraphPreset,
    bubbleMapActionsRef,
    handleRetryGraphLoad,
    setIsCompareModeOpen,
    setIsDiagnosticsOpen,
    setLocale,
    supportedLocales,
    t,
  ]);
}
