import { useEffect, useRef, useState } from "react";
import { SKIN_METADATA } from "../theme/holderPalettes";
import { useI18n } from "../i18n/I18nContext";

export default function Header({
  onSearch,
  onSelectSearchNode,
  searchSuggestions = [],
  recentSearches = [],
  topHolderSuggestion = null,
  onLogoClick,
  searchInputValue,
  tokenInfo,
  blockSyncHeight,
  blockSyncTargetHeight,
  colorTheme,
  onThemeChange,
  graphEdgeLimit,
  graphNodeLimit,
  defaultGraphEdgeLimit,
  defaultGraphNodeLimit,
  onGraphSettingsApply,
  isGraphMaxModeEnabled,
  isConnectionsView,
  availableNodeCount,
  availableEdgeCount,
  renderedNodeCount,
  renderedEdgeCount,
  densityMode,
  onDensityModeChange,
  isFocusMode,
  onFocusModeChange,
  physicsMode,
  onPhysicsModeChange,
  labelDensityMode,
  onLabelDensityModeChange,
  onReplayTutorial,
  tutorialHighlightTarget,
  isMobileViewport = false,
}) {
  const { locale, setLocale, supportedLocales, t } = useI18n();
  const themeOptions = [
    { value: "dark", label: SKIN_METADATA.dark.label },
    { value: "kcal-red", label: SKIN_METADATA["kcal-red"].label },
    { value: "ghost-blue", label: SKIN_METADATA["ghost-blue"].label },
    { value: "light", label: SKIN_METADATA.light.label },
  ];
  const [input, setInput] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [draftEdgeLimit, setDraftEdgeLimit] = useState(String(graphEdgeLimit));
  const [draftNodeLimit, setDraftNodeLimit] = useState(String(graphNodeLimit));
  const searchFormRef = useRef(null);
  const searchInputRef = useRef(null);
  const settingsRef = useRef(null);
  const settingsTriggerRef = useRef(null);
  const [settingsPopoverStyle, setSettingsPopoverStyle] = useState({});
  const [isAdvancedSettingsOpen, setIsAdvancedSettingsOpen] = useState(false);

  useEffect(() => {
    if (!isSettingsOpen) return;
    setDraftEdgeLimit(String(graphEdgeLimit));
    setDraftNodeLimit(String(graphNodeLimit));
  }, [graphEdgeLimit, graphNodeLimit, isSettingsOpen]);

  useEffect(() => {
    const normalizedSearchValue = String(searchInputValue || "");
    setInput(normalizedSearchValue);
  }, [searchInputValue]);

  useEffect(() => {
    if (!isMobileViewport) {
      setIsMobileSearchOpen(false);
    }
  }, [isMobileViewport]);

  useEffect(() => {
    if (!isMobileViewport || !isMobileSearchOpen) return undefined;
    const frameId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isMobileSearchOpen, isMobileViewport]);

  useEffect(() => {
    if (!isSettingsOpen) return undefined;

    function updateSettingsPopoverPosition() {
      const triggerRect = settingsTriggerRef.current?.getBoundingClientRect();
      if (!triggerRect) return;

      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const isMobileViewport = viewportWidth <= 768;

      if (isMobileViewport) {
        const mobileInset = 10;
        const top = Math.min(
          Math.max(mobileInset, Math.round(triggerRect.bottom + 8)),
          Math.max(mobileInset, viewportHeight - 240),
        );
        const maxHeight = Math.max(220, viewportHeight - top - mobileInset);

        setSettingsPopoverStyle({
          left: `${mobileInset}px`,
          top: `${top}px`,
          width: `${Math.max(240, viewportWidth - mobileInset * 2)}px`,
          maxHeight: `${maxHeight}px`,
        });
        return;
      }

      const sideInset = 12;
      const topInset = 8;
      const bottomInset = 12;
      const desiredWidth = Math.min(320, viewportWidth - sideInset * 2);
      const left = Math.min(
        Math.max(sideInset, triggerRect.right - desiredWidth),
        Math.max(sideInset, viewportWidth - desiredWidth - sideInset),
      );
      const maxHeight = Math.min(
        560,
        Math.max(220, viewportHeight - topInset - bottomInset),
      );
      const topPreferred = triggerRect.bottom + 10;
      const top = Math.min(
        Math.max(topInset, topPreferred),
        Math.max(topInset, viewportHeight - maxHeight - bottomInset),
      );

      setSettingsPopoverStyle({
        left: `${left}px`,
        top: `${top}px`,
        width: `${desiredWidth}px`,
        maxHeight: `${maxHeight}px`,
      });
    }

    function handlePointerDown(event) {
      if (settingsRef.current?.contains(event.target)) return;
      setIsSettingsOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsSettingsOpen(false);
      }
    }

    updateSettingsPopoverPosition();

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updateSettingsPopoverPosition);
    window.addEventListener("scroll", updateSettingsPopoverPosition, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updateSettingsPopoverPosition);
      window.removeEventListener("scroll", updateSettingsPopoverPosition, true);
    };
  }, [isSettingsOpen]);

  function parsePositiveInteger(value, fallbackValue) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0
      ? Math.floor(parsed)
      : fallbackValue;
  }

  function sanitizeNonNegativeIntegerInput(value) {
    return String(value ?? "").replace(/[^0-9]/g, "");
  }

  function handleSubmit(e) {
    e.preventDefault();
    setIsSearchFocused(false);
    if (isMobileViewport) {
      setIsMobileSearchOpen(false);
    }
    onSearch(input.trim());
  }

  function handleClear() {
    setInput("");
    setIsSearchFocused(false);
    onSearch("");
  }

  useEffect(() => {
    if (!isSearchFocused && !(isMobileViewport && isMobileSearchOpen)) {
      return undefined;
    }

    function handleOutsidePointerDown(event) {
      if (searchFormRef.current?.contains(event.target)) return;
      setIsSearchFocused(false);
      if (isMobileViewport) {
        setIsMobileSearchOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, [isMobileSearchOpen, isMobileViewport, isSearchFocused]);

  const normalizedSearchInput = input.trim().toLowerCase();
  const matchingSuggestions = normalizedSearchInput
    ? (searchSuggestions || [])
        .filter((item) => {
          const hay = `${item.label || ""} ${item.id || ""} ${item.shortAddr || ""}`.toLowerCase();
          return hay.includes(normalizedSearchInput);
        })
        .slice(0, 6)
    : [];
  const visibleRecentSearches = !normalizedSearchInput
    ? (recentSearches || []).slice(0, 4)
    : [];
  const showSearchSuggestions =
    isSearchFocused &&
    (matchingSuggestions.length > 0 ||
      visibleRecentSearches.length > 0 ||
      (!normalizedSearchInput && Boolean(topHolderSuggestion)));

  function handleSettingsSubmit(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    onGraphSettingsApply?.({
      useMaxMode: false,
      edgeLimit: parsePositiveInteger(draftEdgeLimit, defaultGraphEdgeLimit),
      nodeLimit: parsePositiveInteger(draftNodeLimit, defaultGraphNodeLimit),
    });
    setIsSettingsOpen(false);
  }

  function handleSettingsReset() {
    setDraftEdgeLimit(String(defaultGraphEdgeLimit));
    setDraftNodeLimit(String(defaultGraphNodeLimit));
    onGraphSettingsApply?.({
      useMaxMode: false,
      edgeLimit: defaultGraphEdgeLimit,
      nodeLimit: defaultGraphNodeLimit,
    });
    setIsSettingsOpen(false);
  }

  function handleSettingsUseMax() {
    onGraphSettingsApply?.({ useMaxMode: true });
    setIsSettingsOpen(false);
  }

  function formatCompactUsdPrice(value) {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return "N/A";

    const absoluteValue = Math.abs(numericValue);
    if (absoluteValue >= 1) {
      return `$${numericValue.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    if (absoluteValue >= 0.01) {
      return `$${numericValue.toLocaleString(undefined, {
        minimumFractionDigits: 4,
        maximumFractionDigits: 4,
      })}`;
    }
    if (absoluteValue >= 0.000001) {
      return `$${numericValue.toLocaleString(undefined, {
        minimumFractionDigits: 6,
        maximumFractionDigits: 6,
      })}`;
    }

    return `$${numericValue.toExponential(2)}`;
  }

  const rawPriceChange24h = tokenInfo.priceChange24h;
  const priceChange24h =
    rawPriceChange24h === null ||
    rawPriceChange24h === undefined ||
    rawPriceChange24h === ""
      ? null
      : Number(rawPriceChange24h);
  const hasPrice = Number.isFinite(tokenInfo.price);
  const hasPriceChange = Number.isFinite(priceChange24h);
  const priceUp = hasPriceChange && priceChange24h >= 0;
  const tokenDisplayName = String(tokenInfo.name || "Token").trim() || "Token";
  const hasBlockSyncHeight = Number.isFinite(blockSyncHeight);
  const hasBlockSyncTargetHeight = Number.isFinite(blockSyncTargetHeight);
  const blockSyncLabel = hasBlockSyncHeight
    ? hasBlockSyncTargetHeight
      ? `${Number(blockSyncHeight).toLocaleString()}/${Number(blockSyncTargetHeight).toLocaleString()}`
      : Number(blockSyncHeight).toLocaleString()
    : t("header.syncing");
  const edgeDraftValue = Number(draftEdgeLimit);
  const nodeDraftValue = Number(draftNodeLimit);
  const isEdgeWarningVisible = edgeDraftValue > defaultGraphEdgeLimit;
  const isNodeWarningVisible = nodeDraftValue > defaultGraphNodeLimit;
  const normalizedAvailableNodeCount = Number(availableNodeCount || 0);
  const normalizedAvailableEdgeCount = Number(availableEdgeCount || 0);
  const normalizedRenderedNodeCount = Number(renderedNodeCount || 0);
  const normalizedRenderedEdgeCount = Number(renderedEdgeCount || 0);
  const canUseMaxGraph = isConnectionsView
    ? !(
        normalizedRenderedNodeCount < defaultGraphNodeLimit &&
        normalizedRenderedEdgeCount < defaultGraphEdgeLimit
      )
    : normalizedAvailableNodeCount > normalizedRenderedNodeCount ||
      normalizedAvailableEdgeCount > normalizedRenderedEdgeCount;
  const isSettingsFormValid =
    Number.isFinite(edgeDraftValue) &&
    edgeDraftValue > 0 &&
    Number.isFinite(nodeDraftValue) &&
    nodeDraftValue > 0;

  return (
    <header className="header">
      <div className="header-brand">
        <div
          className="header-logo"
          role="button"
          tabIndex={0}
          onClick={() => onLogoClick?.()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onLogoClick?.();
            }
          }}
          aria-label="Go to initial Soul graph"
          title="Go to initial Soul graph"
        >
          <img
            className="header-logo-icon"
            src={`${import.meta.env.BASE_URL}phantasmaMaps-192.png`}
            alt="PhantasmaMaps logo"
          />
          <span className="header-logo-text" translate="no">
            Phantasma<span className="header-logo-accent">Maps</span>
          </span>
        </div>
        <div className="header-context">
          <span className="header-context-eyebrow">{t("header.eyebrow")}</span>
          <span className="header-context-title">
            <span translate="no">{tokenDisplayName}</span>{" "}
            {t("header.tokenDistributionMap", { symbol: "" }).trim()}
          </span>
        </div>
      </div>

      {!isMobileViewport || isMobileSearchOpen ? (
        <form
          ref={searchFormRef}
          className={`header-search ${isMobileViewport && isMobileSearchOpen ? "is-mobile-search-open" : ""} ${tutorialHighlightTarget === "search" ? "tutorial-highlight" : ""}`}
          onSubmit={handleSubmit}
        >
          <span className="header-search-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" role="presentation">
              <path
                d="M10.5 4.75a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5Zm0-1.5a7.25 7.25 0 1 1 4.5 12.94l4.4 4.41-1.06 1.06-4.4-4.4a7.25 7.25 0 0 1-3.44.87 7.25 7.25 0 0 1 0-14.5Z"
                fill="currentColor"
              />
            </svg>
          </span>
          <input
            ref={searchInputRef}
            id="header-search-input"
            className="header-search-input"
            type="text"
            placeholder={t("header.searchPlaceholder")}
            value={input}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => {
              setInput(e.target.value);
              setIsSearchFocused(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setIsSearchFocused(false);
                if (isMobileViewport) {
                  setIsMobileSearchOpen(false);
                }
              }
            }}
            autoComplete="off"
          />
          {showSearchSuggestions ? (
            <div
              className="header-search-suggestions"
              role="listbox"
              aria-label="Search suggestions"
            >
              {matchingSuggestions.length > 0 ? (
                <>
                  <div className="header-search-suggestions-label">
                    {t("header.matchingHolders")}
                  </div>
                  {matchingSuggestions.map((node) => (
                    <button
                      key={node.id}
                      type="button"
                      className="header-search-suggestion-item"
                      role="option"
                      onClick={() => {
                        setInput(node.label || node.id);
                        setIsSearchFocused(false);
                        if (isMobileViewport) {
                          setIsMobileSearchOpen(false);
                        }
                        if (onSelectSearchNode) {
                          onSelectSearchNode(node);
                        } else {
                          onSearch(node.id);
                        }
                      }}
                    >
                      <span>{node.label || node.shortAddr}</span>
                      <span
                        className="header-search-suggestion-meta"
                        translate="no"
                      >
                        {node.shortAddr}
                      </span>
                    </button>
                  ))}
                </>
              ) : (
                <>
                  {topHolderSuggestion ? (
                    <>
                      <div className="header-search-suggestions-label">
                        {t("header.quickJump")}
                      </div>
                      <button
                        type="button"
                        className="header-search-suggestion-item"
                        role="option"
                        onClick={() => {
                          setInput(
                            topHolderSuggestion.label || topHolderSuggestion.id,
                          );
                          setIsSearchFocused(false);
                          if (isMobileViewport) {
                            setIsMobileSearchOpen(false);
                          }
                          if (onSelectSearchNode) {
                            onSelectSearchNode(topHolderSuggestion);
                          } else {
                            onSearch(topHolderSuggestion.id);
                          }
                        }}
                      >
                        <span>
                          {t("header.inspectTopHolder", {
                            name:
                              topHolderSuggestion.label ||
                              topHolderSuggestion.shortAddr,
                          })}
                        </span>
                        <span
                          className="header-search-suggestion-meta"
                          translate="no"
                        >
                          {topHolderSuggestion.shortAddr}
                        </span>
                      </button>
                    </>
                  ) : null}
                  {visibleRecentSearches.length > 0 ? (
                    <>
                      <div className="header-search-suggestions-label">
                        {t("header.recentSearches")}
                      </div>
                      {visibleRecentSearches.map((recent) => (
                        <button
                          key={recent}
                          type="button"
                          className="header-search-suggestion-item"
                          role="option"
                          onClick={() => {
                            setInput(recent);
                            setIsSearchFocused(false);
                            if (isMobileViewport) {
                              setIsMobileSearchOpen(false);
                            }
                            onSearch(recent);
                          }}
                        >
                          <span translate="no">{recent}</span>
                          <span className="header-search-suggestion-meta">
                            {t("header.recentSearches")}
                          </span>
                        </button>
                      ))}
                    </>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
          {input && (
            <button
              type="button"
              className="header-search-clear"
              onClick={handleClear}
              aria-label={t("header.clearSearch")}
            >
              ✕
            </button>
          )}
          {!input ? (
            <span className="header-search-shortcut" aria-hidden="true">
              /
            </span>
          ) : null}
          <button
            type="submit"
            className="header-search-btn"
            aria-label={t("header.submitSearch")}
          >
            <span className="header-search-btn-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" role="presentation">
                <path
                  d="M10.5 4.75a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5Zm0-1.5a7.25 7.25 0 1 1 4.5 12.94l4.4 4.41-1.06 1.06-4.4-4.4a7.25 7.25 0 0 1-3.44.87 7.25 7.25 0 0 1 0-14.5Z"
                  fill="currentColor"
                />
              </svg>
            </span>
            <span className="header-search-btn-label">
              {t("header.searchLabel")}
            </span>
          </button>
          {isMobileViewport ? (
            <button
              type="button"
              className="header-search-mobile-close"
              onClick={() => {
                setIsMobileSearchOpen(false);
                setIsSearchFocused(false);
              }}
              aria-label={t("header.closeSearch")}
              title={t("header.closeSearch")}
            >
              ✕
            </button>
          ) : null}
        </form>
      ) : null}

      <div className="header-settings" ref={settingsRef}>
        {isMobileViewport && !isMobileSearchOpen ? (
          <button
            type="button"
            className={`header-mobile-search-toggle ${tutorialHighlightTarget === "search" ? "tutorial-highlight" : ""}`}
            onClick={() => setIsMobileSearchOpen(true)}
            aria-label={t("header.searchLabel")}
            title={t("header.searchPlaceholder")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M10.5 4.75a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5Zm0-1.5a7.25 7.25 0 1 1 4.5 12.94l4.4 4.41-1.06 1.06-4.4-4.4a7.25 7.25 0 0 1-3.44.87 7.25 7.25 0 0 1 0-14.5Z"
                fill="currentColor"
              />
            </svg>
          </button>
        ) : null}
        {isGraphMaxModeEnabled ? (
          <span
            className="header-settings-badge"
            title={t("header.maxActiveTitle")}
          >
            {t("header.maxActive")}
          </span>
        ) : null}
        <button
          type="button"
          ref={settingsTriggerRef}
          className={`header-settings-trigger ${isSettingsOpen ? "is-active" : ""} ${tutorialHighlightTarget === "settings" ? "tutorial-highlight" : ""}`}
          onClick={() => setIsSettingsOpen((current) => !current)}
          aria-label={t("header.openSettings")}
          aria-expanded={isSettingsOpen}
          title={t("header.settingsTitle")}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.08 7.08 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.58.23-1.13.54-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.7 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.82 14.52a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .6.22l2.39-.96c.5.4 1.05.71 1.63.94l.36 2.54a.5.5 0 0 0 .5.42h3.84a.5.5 0 0 0 .5-.42l.36-2.54c.58-.23 1.13-.54 1.63-.94l2.39.96a.5.5 0 0 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z"
              fill="currentColor"
            />
          </svg>
        </button>
        {isSettingsOpen ? (
          <form
            className="header-settings-popout"
            onSubmit={handleSettingsSubmit}
            style={settingsPopoverStyle}
          >
            <div className="header-settings-popout-head">
              <div className="header-settings-popout-title">
                <strong>{t("header.settingsHeading")}</strong>
                <span>{t("header.settingsSubtitle")}</span>
              </div>
              <button
                type="button"
                className="header-settings-close"
                onClick={() => setIsSettingsOpen(false)}
                aria-label={t("header.closeSettings")}
                title={t("header.closeSettingsTitle")}
              >
                ×
              </button>
            </div>
            <div className="header-settings-section">
              <strong className="header-settings-section-title">
                {t("header.displaySection")}
              </strong>
              <div className="header-settings-display-grid">
                <label
                  className="header-theme"
                  title={t("header.themeTitle")}
                >
                  <span className="header-theme-label">
                    {t("header.themeLabel")}
                  </span>
                  <select
                    className="header-theme-select"
                    value={colorTheme}
                    onChange={(e) =>
                      onThemeChange && onThemeChange(e.target.value)
                    }
                  >
                    {themeOptions.map((themeOption) => (
                      <option key={themeOption.value} value={themeOption.value}>
                        {themeOption.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label
                  className="header-theme"
                  title={t("header.densityTitle")}
                >
                  <span className="header-theme-label">
                    {t("header.densityLabel")}
                  </span>
                  <select
                    className="header-theme-select"
                    value={densityMode || "comfortable"}
                    onChange={(e) => onDensityModeChange?.(e.target.value)}
                  >
                    <option value="comfortable">
                      {t("header.densityComfortable")}
                    </option>
                    <option value="compact">
                      {t("header.densityCompact")}
                    </option>
                  </select>
                </label>
                <label
                  className="header-theme"
                  title={t("header.focusModeTitle")}
                >
                  <span className="header-theme-label">
                    {t("header.focusModeLabel")}
                  </span>
                  <button
                    type="button"
                    className={`header-focus-toggle ${isFocusMode ? "is-active" : ""}`}
                    onClick={() => onFocusModeChange?.(!isFocusMode)}
                    aria-pressed={isFocusMode}
                    title={t("header.focusModeBtnTitle")}
                  >
                    {isFocusMode ? t("header.enabled") : t("header.disabled")}
                  </button>
                </label>
                <label
                  className="header-theme"
                  title={t("header.physicsTitle")}
                >
                  <span className="header-theme-label">
                    {t("header.physicsLabel")}
                  </span>
                  <select
                    className="header-theme-select"
                    value={physicsMode || "balanced"}
                    onChange={(e) => onPhysicsModeChange?.(e.target.value)}
                    aria-label={t("header.physicsLabel")}
                  >
                    <option value="fast">{t("header.physicsFast")}</option>
                    <option value="balanced">
                      {t("header.physicsBalanced")}
                    </option>
                    <option value="detailed">
                      {t("header.physicsDetailed")}
                    </option>
                  </select>
                </label>
                <label
                  className="header-theme"
                  title={t("header.labelDensityTitle")}
                >
                  <span className="header-theme-label">
                    {t("header.labelDensityLabel")}
                  </span>
                  <select
                    className="header-theme-select"
                    value={labelDensityMode || "balanced"}
                    onChange={(e) => onLabelDensityModeChange?.(e.target.value)}
                    aria-label={t("header.labelDensityLabel")}
                  >
                    <option value="minimal">
                      {t("header.labelDensityMinimal")}
                    </option>
                    <option value="balanced">
                      {t("header.labelDensityNormal")}
                    </option>
                    <option value="detailed">
                      {t("header.labelDensityRich")}
                    </option>
                  </select>
                </label>
                <label
                  className="header-theme"
                  title={t("header.languageTitle")}
                >
                  <span className="header-theme-label">
                    {t("header.languageLabel")}
                  </span>
                  <select
                    className="header-theme-select"
                    value={locale}
                    onChange={(e) => setLocale(e.target.value)}
                    aria-label={t("header.languageLabel")}
                  >
                    {supportedLocales.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.nativeLabel}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div
                className="header-skin-swatches"
                role="group"
                aria-label="Visual skin presets"
              >
                {themeOptions.map((themeOption) => {
                  const meta = SKIN_METADATA[themeOption.value];
                  const isActive = colorTheme === themeOption.value;
                  return (
                    <button
                      key={themeOption.value}
                      type="button"
                      className={`header-skin-swatch-btn ${isActive ? "is-active" : ""}`}
                      onClick={() => onThemeChange?.(themeOption.value)}
                      aria-pressed={isActive}
                      title={meta?.tagline || themeOption.label}
                    >
                      <span className="header-skin-swatch-dots" aria-hidden="true">
                        {(meta?.swatches || []).map((swatch, index) => (
                          <span
                            key={`${themeOption.value}-${index}`}
                            className="header-skin-swatch-dot"
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </span>
                      <span className="header-skin-swatch-name">
                        {themeOption.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="header-settings-section header-settings-help-section">
              <strong className="header-settings-section-title">
                {t("header.tutorialSection")}
              </strong>
              <span className="header-settings-help-copy">
                {t("header.tutorialCopy")}
              </span>
              <button
                type="button"
                className={`header-settings-help-button ${tutorialHighlightTarget === "settings" ? "tutorial-highlight" : ""}`}
                onClick={() => {
                  onReplayTutorial?.();
                  setIsSettingsOpen(false);
                }}
              >
                {t("header.replayTutorial")}
              </button>
            </div>
            <div className="header-settings-stats" aria-live="polite">
              <div className="header-settings-stat">
                <span>{t("header.renderedNodes")}</span>
                <strong>
                  {Number(renderedNodeCount || 0).toLocaleString()}
                </strong>
              </div>
              <div className="header-settings-stat">
                <span>{t("header.renderedEdges")}</span>
                <strong>
                  {Number(renderedEdgeCount || 0).toLocaleString()}
                </strong>
              </div>
            </div>
            <div className="header-settings-advanced-toggle-wrap">
              <button
                type="button"
                className={`header-settings-advanced-toggle ${isAdvancedSettingsOpen ? "is-open" : ""}`}
                onClick={() => setIsAdvancedSettingsOpen((current) => !current)}
                aria-expanded={isAdvancedSettingsOpen}
                title={t("header.showAdvanced")}
              >
                {isAdvancedSettingsOpen
                  ? t("header.hideAdvanced")
                  : t("header.showAdvanced")}
              </button>
            </div>
            {isAdvancedSettingsOpen ? (
              <>
                <div className="header-settings-max-mode">
                  <div className="header-settings-max-copy">
                    <strong>{t("header.useMaxTitle")}</strong>
                    <span>{t("header.useMaxCopy")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSettingsUseMax}
                    disabled={isGraphMaxModeEnabled || !canUseMaxGraph}
                  >
                    {isGraphMaxModeEnabled
                      ? t("header.maxEnabledButton")
                      : t("header.useMaxButton")}
                  </button>
                </div>
                <label className="header-settings-field">
                  <span>{t("header.maxEdgeLabel")}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={draftEdgeLimit}
                    onChange={(event) =>
                      setDraftEdgeLimit(
                        sanitizeNonNegativeIntegerInput(event.target.value),
                      )
                    }
                  />
                  <small>
                    {t("header.maxEdgeHint", {
                      value: defaultGraphEdgeLimit.toLocaleString(),
                    })}
                  </small>
                  {isEdgeWarningVisible ? (
                    <p className="header-settings-warning">
                      {t("header.maxEdgeWarning", {
                        limit: defaultGraphEdgeLimit.toLocaleString(),
                      })}
                    </p>
                  ) : null}
                </label>
                <label className="header-settings-field">
                  <span>{t("header.maxNodeLabel")}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={draftNodeLimit}
                    onChange={(event) =>
                      setDraftNodeLimit(
                        sanitizeNonNegativeIntegerInput(event.target.value),
                      )
                    }
                  />
                  <small>
                    {t("header.maxNodeHint", {
                      value: defaultGraphNodeLimit.toLocaleString(),
                    })}
                  </small>
                  {isNodeWarningVisible ? (
                    <p className="header-settings-warning">
                      {t("header.maxNodeWarning", {
                        limit: defaultGraphNodeLimit.toLocaleString(),
                      })}
                    </p>
                  ) : null}
                </label>
                <div className="header-settings-actions">
                  <button type="button" onClick={handleSettingsReset}>
                    {t("header.resetDefaults")}
                  </button>
                  <button
                    type="button"
                    onClick={handleSettingsSubmit}
                    disabled={!isSettingsFormValid}
                  >
                    {t("header.applyGraphSettings")}
                  </button>
                </div>
              </>
            ) : null}
          </form>
        ) : null}
      </div>

      <div className="header-meta">
        <div
          className="header-sync"
          title={t("header.chainTitle")}
        >
          <div className="header-status-metrics">
            <span
              className="header-status-chip header-status-chip-chain"
              title={t("header.chainTitle")}
            >
              <span className="header-chain-dot" />
              <span className="header-status-chip-label">
                {t("header.chainLabel")}
              </span>
              <strong className="header-status-chip-value" translate="no">
                Phantasma Gen3
              </strong>
            </span>
            <span
              className="header-status-chip header-status-chip-block"
              title={t("header.blockSyncDefaultTitle")}
            >
              <span className="header-status-chip-label">
                {t("header.blockSyncLabel")}
              </span>
              <strong className="header-status-chip-value" translate="no">
                {blockSyncLabel}
              </strong>
            </span>
            <span
              className="header-status-chip header-status-chip-market"
              title={t("header.tokenPriceTitle")}
            >
              <span className="header-status-chip-label" translate="no">
                {tokenDisplayName}
              </span>
              <strong className="header-status-chip-value" translate="no">
                {hasPrice ? formatCompactUsdPrice(tokenInfo.price) : t("common.na")}
              </strong>
              {hasPrice && hasPriceChange ? (
                <span
                  className={`header-price-change ${priceUp ? "up" : "down"}`}
                >
                  {priceUp ? "▲" : "▼"} {Math.abs(priceChange24h).toFixed(2)}%
                </span>
              ) : null}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
