import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Header from "./components/Header";
import BubbleMap from "./components/BubbleMap";
import StatsPanel from "./components/StatsPanel";
import SelectedNodeCard from "./components/SelectedNodeCard";
import AppShellBar from "./components/AppShellBar";
import SavedViewsPopout from "./components/SavedViewsPopout";
import ComparePopout from "./components/ComparePopout";
import DiagnosticsPopout from "./components/DiagnosticsPopout";
import ExportPresetsPopout from "./components/ExportPresetsPopout";
import CommandPalette from "./components/CommandPalette";
import WelcomeDialog from "./components/WelcomeDialog";
import TourPanel from "./components/TourPanel";
import MapLoadingOverlay from "./components/MapLoadingOverlay";
import LiveInsightBar from "./components/LiveInsightBar";
import SaturnTradeBanner from "./components/SaturnTradeBanner";
import ToastBanner from "./components/ToastBanner";
import TranslatePromptBanner from "./components/TranslatePromptBanner";
import { I18nProvider, useI18n } from "./i18n/I18nContext";
import { resolveLensBucketLabel, resolveLensMetaText } from "./i18n/lensLabels";
import useSaturnTrades from "./hooks/useSaturnTrades";
import useTransactionState from "./hooks/useTransactionState";
import useUrlState, { readUrlParams } from "./hooks/useUrlState";
import useTokenMetadataPolling from "./hooks/useTokenMetadataPolling";
import useTokenTopMovers from "./hooks/useTokenTopMovers";
import useAvailableTokens from "./hooks/useAvailableTokens";
import useMapLoadingPhase from "./hooks/useMapLoadingPhase";
import useTokenGraphLoader from "./hooks/useTokenGraphLoader";
import useSoulPricePolling from "./hooks/useSoulPricePolling";
import useTrackedTokenPrice from "./hooks/useTrackedTokenPrice";
import useSyncStatusPolling from "./hooks/useSyncStatusPolling";
import useSelectedNodeTransactions from "./hooks/useSelectedNodeTransactions";
import useSelectedNodeActivity from "./hooks/useSelectedNodeActivity";
import useSelectedNodeIntel from "./hooks/useSelectedNodeIntel";
import useTraceDbPaths from "./hooks/useTraceDbPaths";
import useCompareSnapshot from "./hooks/useCompareSnapshot";
import usePopoutDismissal from "./hooks/usePopoutDismissal";
import useActiveTokenInfo from "./hooks/useActiveTokenInfo";
import useSelectedNodeTransfers from "./hooks/useSelectedNodeTransfers";
import useFilteredTransactions from "./hooks/useFilteredTransactions";
import useMapRecoveryState from "./hooks/useMapRecoveryState";
import useExecutiveSummary from "./hooks/useExecutiveSummary";
import useCommandPaletteActions from "./hooks/useCommandPaletteActions";
import useWalletPersonalization from "./hooks/useWalletPersonalization";
import { ONBOARDING_TUTORIAL_STEPS } from "./data/onboardingSteps";
import {
  applyCurrentSupplyToNodes,
  buildTracePathGraph,
  getLinkKey,
  normalizeAmount,
  shortenAddress,
} from "./graph/graphData";
import {
  fetchTokenFlowAnalytics,
  fetchTokenHealthAnalytics,
  fetchTokenNetworkAnalytics,
  fetchTransactionsPageForAddress as fetchTransactionsPageForAddressFromApi,
} from "./api/mapsApi";
import {
  buildLensOverlay,
  MAP_LENS_META,
  MAP_LENS_MODES,
  normalizeMapLensMode,
} from "./graph/lensOverlays";
import { HOLDER_TYPES, MOCK_TOKEN_SYMBOLS, TOKEN_INFO } from "./data/mockData";
import {
  ALLOWED_COLOR_THEMES,
  COLOR_THEME_STORAGE_KEY,
  DEFAULT_MAPS_API_TOKEN_SYMBOL,
  DENSITY_MODE_STORAGE_KEY,
  DISCOVERY_HINTS_DISMISSED_KEY,
  FOCUS_MODE_STORAGE_KEY,
  MAP_LOADING_COMPLETE_HOLD_MS,
  MAP_LOADING_EXIT_MS,
  MAP_LOADING_SLOW_THRESHOLD_MS,
  MAPS_API_BASE_URL,
  MAPS_API_GRAPH_EDGE_LIMIT,
  MAPS_API_GRAPH_NODE_LIMIT,
  MAPS_API_GRAPH_TOP_HOLDERS_LIMIT,
  MAPS_API_REQUEST_TIMEOUT_MS,
  MOBILE_MEDIA_QUERY,
  ONBOARDING_DISMISSED_STORAGE_KEY,
  PHANTASMA_EXPLORER_BASE,
  PHANTASMA_TX_EXPLORER_BASE,
  resolveMapLoadingProfile,
  SAVED_VIEWS_STORAGE_KEY,
  STATS_PANEL_STORAGE_KEY,
  TOKEN_SNAPSHOT_HISTORY_STORAGE_KEY,
  TOKEN_SNAPSHOTS_STORAGE_KEY,
  TOKEN_SYMBOL_STORAGE_KEY,
  TRACE_LEGEND_UI_STORAGE_KEY,
  TRACE_PATH_COLOR_PALETTE,
  TRACE_PATH_HIGHLIGHT_LIMIT,
  TRACE_PATH_LIST_LIMIT,
  TRACE_PATH_RENDER_LIMIT,
  TRACE_TOOL_UI_STORAGE_KEY,
  USER_SKILL_LEVEL_KEY,
} from "./config/appConfig";
import {
  fetchTokenSnapshot,
  mergeSnapshotIntoHistory,
  normalizeTokenSnapshot,
  normalizeTokenSnapshotHistory,
} from "./graph/tokenSnapshots";
import {
  fmtSharePct,
  fmtTokenAmount,
  fmtUsdAmount,
  formatUtcDateTime,
  isLikelyWalletAddress,
  makeExportFileName,
  normalizePositiveInteger,
  rowsToCsv,
  toUtcDateTimeInputValue,
} from "./lib/format";
import {
  buildApiErrorRecord,
  buildTokenNotFoundStatus,
  isTokenNotFoundError,
} from "./api/apiErrors";
import {
  buildConnectionsGraphFromConnections,
  getLinkEndpointId,
  getMockTokenData,
  limitGraphForDisplay,
} from "./graph/graphBuilders";
import {
  buildTransactionApiFilters,
  mapApiTransaction,
  toTransactionExportRows,
  transactionExportRowsToCsv,
} from "./lib/walletTransactions";
import { downloadBlobFile } from "./lib/download";
import { hashToHue, hslToRgbString } from "./lib/color";
import "./App.css";
import "./styles/feature-polish.css";
import "./styles/ux-improvements.css";
import "./styles/onboarding.css";
import "./styles/theme-skins.css";
import "./styles/mobile-revamp.css";
import "./styles/wallet-intel.css";

const loadAnalyticsModal = () => import("./components/AnalyticsModal");
const loadTransactionsModal = () => import("./components/TransactionsModal");
const loadTraceToolForm = () => import("./components/TraceToolForm");
const loadTraceLegend = () => import("./components/TraceLegend");

const AnalyticsModal = lazy(loadAnalyticsModal);
const TransactionsModal = lazy(loadTransactionsModal);
const TraceToolForm = lazy(loadTraceToolForm);
const TraceLegend = lazy(loadTraceLegend);

function AppContent() {
  const { locale, setLocale, supportedLocales, t, reportDetectedCountry } =
    useI18n();
  const initialUrlParams = useMemo(() => readUrlParams(), []);
  const bubbleMapActionsRef = useRef(null);
  const commandButtonRef = useRef(null);
  const savedViewsButtonRef = useRef(null);
  const compareButtonRef = useRef(null);
  const analyticsButtonRef = useRef(null);
  const exportPresetsButtonRef = useRef(null);
  const diagnosticsButtonRef = useRef(null);
  const traceToggleButtonRef = useRef(null);
  const savedViewsPopoutRef = useRef(null);
  const comparePopoutRef = useRef(null);
  const diagnosticsPopoutRef = useRef(null);
  const exportPresetsPopoutRef = useRef(null);
  const traceToolPanelRef = useRef(null);
  const traceLegendPanelRef = useRef(null);
  const pendingMobileFitKeyRef = useRef(null);
  const exportMenuRef = useRef(null);
  const exportStatusTimeoutRef = useRef(null);
  const dirFilterRef = useRef(null);
  const counterpartyFilterRef = useRef(null);
  const timeFilterRef = useRef(null);
  const amountFilterRef = useRef(null);
  const usdFilterRef = useRef(null);
  const selectedNodeActivityCacheRef = useRef(new Map());
  const selectedNodeIntelCacheRef = useRef(new Map());
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedNodeIntel, setSelectedNodeIntel] = useState(null);
  const [isSelectedNodeIntelLoading, setIsSelectedNodeIntelLoading] =
    useState(false);
  const [, setHoveredNode] = useState(null);
  const [isTransfersModalOpen, setIsTransfersModalOpen] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(null);
  const [copiedTxHash, setCopiedTxHash] = useState(null);
  const [mapLensMode, setMapLensMode] = useState(() =>
    normalizeMapLensMode(initialUrlParams.lens),
  );
  const [activeHolderTypeFilter, setActiveHolderTypeFilter] = useState(() =>
    String(initialUrlParams.legend || "").trim(),
  );
  const handleMapLensChange = useCallback((nextLens) => {
    const normalized = normalizeMapLensMode(nextLens);
    setMapLensMode((current) => {
      if (current !== normalized) {
        setActiveHolderTypeFilter("");
      }
      return normalized;
    });
  }, []);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const {
    activeTransactionFilter,
    setActiveTransactionFilter,
    transactionDirFilter,
    setTransactionDirFilter,
    transactionEventKindFilter,
    setTransactionEventKindFilter,
    transactionIncludeGasFees,
    setTransactionIncludeGasFees,
    transactionCounterpartyFilter,
    setTransactionCounterpartyFilter,
    transactionStartTime,
    setTransactionStartTime,
    transactionEndTime,
    setTransactionEndTime,
    transactionMinAmount,
    setTransactionMinAmount,
    transactionMaxAmount,
    setTransactionMaxAmount,
    transactionMinUsd,
    setTransactionMinUsd,
    transactionMaxUsd,
    setTransactionMaxUsd,
    transactionSortBy,
    setTransactionSortBy,
    transactionSortDirection,
    setTransactionSortDirection,
    transactionPage,
    setTransactionPage,
    resetTransactionState,
  } = useTransactionState();
  const [liveTokenInfo, setLiveTokenInfo] = useState(() => ({
    ...TOKEN_INFO,
    price: null,
    priceChange24h: null,
  }));
  const [trackedTokenQuotes, setTrackedTokenQuotes] = useState({});
  const [selectedTokenSymbol, setSelectedTokenSymbol] = useState(() => {
    const urlToken = initialUrlParams.tokenSymbol;
    if (urlToken) return urlToken;
    try {
      const stored = window.localStorage.getItem(TOKEN_SYMBOL_STORAGE_KEY);
      return stored || DEFAULT_MAPS_API_TOKEN_SYMBOL;
    } catch {
      return DEFAULT_MAPS_API_TOKEN_SYMBOL;
    }
  });
  const previousSelectedTokenSymbolRef = useRef(selectedTokenSymbol);
  const initialNodeIdFromUrlRef = useRef(initialUrlParams.nodeId);
  // Transaction filters only apply to a selected wallet, so URL values wait
  // until the URL node is restored (selection changes reset the filters).
  const initialTransactionFiltersFromUrlRef = useRef({
    dir: ["from", "to"].includes(initialUrlParams.txDir)
      ? initialUrlParams.txDir
      : "",
    counterparty: String(initialUrlParams.txCounterparty || "").trim(),
  });
  const initialRootAddressFromUrlRef = useRef(initialUrlParams.rootAddress);
  const [apiTokenSymbols, setApiTokenSymbols] = useState([]);
  const [availableTokenIconSymbols, setAvailableTokenIconSymbols] = useState([]);
  const tokenIconSet = useMemo(
    () => new Set(availableTokenIconSymbols),
    [availableTokenIconSymbols],
  );
  const [availableSaturnTokenSymbols, setAvailableSaturnTokenSymbols] = useState([]);
  const saturnTokenSet = useMemo(
    () => new Set(availableSaturnTokenSymbols),
    [availableSaturnTokenSymbols],
  );
  const [apiTokenInfo, setApiTokenInfo] = useState(null);
  const [trackedTokenSupply, setTrackedTokenSupply] = useState(0);
  const [tokenSelectorStatus, setTokenSelectorStatus] = useState("");
  const [mapNodes, setMapNodes] = useState([]);
  const [summaryNodes, setSummaryNodes] = useState([]);
  const [mapLinks, setMapLinks] = useState([]);
  const [isMapLoading, setIsMapLoading] = useState(false);
  const [isMapLoaderVisible, setIsMapLoaderVisible] = useState(false);
  const [isMapLoaderExiting, setIsMapLoaderExiting] = useState(false);
  const [isMapLoadingReadyState, setIsMapLoadingReadyState] = useState(false);
  const [isMapLoadingSlow, setIsMapLoadingSlow] = useState(false);
  const [mapLoadingProgress, setMapLoadingProgress] = useState(0);
  const [mapLoadingProfile, setMapLoadingProfile] = useState(() =>
    resolveMapLoadingProfile(200, 300),
  );
  const [mapLoadingEvidence, setMapLoadingEvidence] = useState({
    wallets: null,
    links: null,
  });
  const [mapLoadingDisplayedPhase, setMapLoadingDisplayedPhase] =
    useState("balances");
  const [mapDataStatus, setMapDataStatus] = useState("");
  const [isUsingMockApiFallback, setIsUsingMockApiFallback] = useState(false);
  const [lastApiError, setLastApiError] = useState(null);
  const [selectedNodeApiTransactions, setSelectedNodeApiTransactions] =
    useState([]);
  const [
    selectedNodeApiTransactionsTotal,
    setSelectedNodeApiTransactionsTotal,
  ] = useState(0);
  const [
    selectedNodeApiTransactionsError,
    setSelectedNodeApiTransactionsError,
  ] = useState("");
  const [
    isSelectedNodeTransactionsLoading,
    setIsSelectedNodeTransactionsLoading,
  ] = useState(false);
  const [connectionMinAmount, setConnectionMinAmount] = useState("");
  const [isTransactionsExporting, setIsTransactionsExporting] = useState(false);
  const [transactionsExportStatus, setTransactionsExportStatus] = useState("");
  const [selectedNodeSparkline, setSelectedNodeSparkline] = useState([]);
  const [isSelectedNodeActivityLoading, setIsSelectedNodeActivityLoading] =
    useState(false);
  const [priceLastUpdatedAt, setPriceLastUpdatedAt] = useState(null);
  const [blockSyncHeight, setBlockSyncHeight] = useState(null);
  const [blockSyncTargetHeight, setBlockSyncTargetHeight] = useState(null);
  const [blockSyncUpdatedAt, setBlockSyncUpdatedAt] = useState(null);
  const [searchQuery, setSearchQuery] = useState(() =>
    String(initialUrlParams.query || "").trim(),
  );
  const [searchedRootAddress, setSearchedRootAddress] = useState(() =>
    String(initialUrlParams.rootAddress || "").trim(),
  );
  const [graphEdgeLimit, setGraphEdgeLimit] = useState(
    MAPS_API_GRAPH_EDGE_LIMIT,
  );
  const [graphNodeLimit, setGraphNodeLimit] = useState(
    MAPS_API_GRAPH_NODE_LIMIT,
  );
  const [isGraphMaxModeEnabled, setIsGraphMaxModeEnabled] = useState(false);
  const [isGraphEnrichmentEnabled, setIsGraphEnrichmentEnabled] =
    useState(false);
  const [isGraphEnrichmentLoading, setIsGraphEnrichmentLoading] =
    useState(false);
  const [overallMaxGraphStats, setOverallMaxGraphStats] = useState({
    wallets: 0,
    connections: 0,
  });
  const [isConnectionsView, setIsConnectionsView] = useState(
    () =>
      (!String(initialUrlParams.traceFrom || "").trim() ||
        !String(initialUrlParams.traceTo || "").trim()) &&
      (String(initialUrlParams.view || "token").trim() === "connections" ||
        Boolean(String(initialUrlParams.rootAddress || "").trim())),
  );
  const [connectionsGraphContext, setConnectionsGraphContext] = useState(null);
  const activeGraphRootAddress = useMemo(
    () => String(searchedRootAddress || "").trim(),
    [searchedRootAddress],
  );
  const canEnhanceTopLevelGraph =
    !isConnectionsView &&
    !String(activeGraphRootAddress || "").trim() &&
    !isGraphMaxModeEnabled &&
    MAPS_API_GRAPH_TOP_HOLDERS_LIMIT > 0;
  const [colorTheme, setColorTheme] = useState(() => {
    try {
      const stored = window.localStorage.getItem(COLOR_THEME_STORAGE_KEY);
      return ALLOWED_COLOR_THEMES.has(stored) ? stored : "dark";
    } catch {
      return "dark";
    }
  });
  const [isStatsCollapsed, setIsStatsCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(STATS_PANEL_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [densityMode, setDensityMode] = useState(() => {
    const urlDensity = String(initialUrlParams.density || "").trim();
    if (urlDensity === "compact" || urlDensity === "comfortable") {
      return urlDensity;
    }

    try {
      const stored = window.localStorage.getItem(DENSITY_MODE_STORAGE_KEY);
      if (stored === "compact" || stored === "comfortable") {
        return stored;
      }
    } catch {
      // Ignore storage access issues.
    }

    return "comfortable";
  });
  const [isOnboardingVisible, setIsOnboardingVisible] = useState(() => {
    try {
      return (
        window.localStorage.getItem(ONBOARDING_DISMISSED_STORAGE_KEY) !== "true"
      );
    } catch {
      return true;
    }
  });
  const [userSkillLevel, setUserSkillLevel] = useState(() => {
    try {
      const stored = window.localStorage.getItem(USER_SKILL_LEVEL_KEY);
      return stored === "power-user" ? "power-user" : "beginner";
    } catch {
      return "beginner";
    }
  });
  const [isOnboardingAt, setIsOnboardingAt] = useState("skill-selection");
  const [onboardingTutorialStep, setOnboardingTutorialStep] = useState(0);
  const [discoveryHintsDismissed] = useState(() => {
    try {
      return (
        window.localStorage.getItem(DISCOVERY_HINTS_DISMISSED_KEY) === "true"
      );
    } catch {
      return false;
    }
  });
  const [isMobileViewport, setIsMobileViewport] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return false;
    }

    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  });
  const [isMobileStatsOpen, setIsMobileStatsOpen] = useState(false);
  const [isSaturnBannerDismissed, setIsSaturnBannerDismissed] = useState(false);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window === "undefined" ? 0 : window.innerWidth,
    height: typeof window === "undefined" ? 0 : window.innerHeight,
  }));
  const [isFocusMode, setIsFocusMode] = useState(() => {
    try {
      return window.localStorage.getItem(FOCUS_MODE_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [mapRefreshNonce, setMapRefreshNonce] = useState(0);
  const [activeMotionCue, setActiveMotionCue] = useState("");
  const motionCueTimerRef = useRef(null);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [commandPaletteQuery, setCommandPaletteQuery] = useState("");
  const [isSavedViewsOpen, setIsSavedViewsOpen] = useState(false);
  const [savedViews, setSavedViews] = useState(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_VIEWS_STORAGE_KEY);
      const parsed = JSON.parse(raw || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [savedViewName, setSavedViewName] = useState("");
  const [physicsMode, setPhysicsMode] = useState("balanced");
  const [labelDensityMode, setLabelDensityMode] = useState("balanced");
  const [traceFromNodeId, setTraceFromNodeId] = useState("");
  const [traceToNodeId, setTraceToNodeId] = useState("");
  const [traceFromQuery, setTraceFromQuery] = useState(() =>
    String(initialUrlParams.traceFrom || "").trim(),
  );
  const [traceToQuery, setTraceToQuery] = useState(() =>
    String(initialUrlParams.traceTo || "").trim(),
  );
  const [isTraceToolOpen, setIsTraceToolOpen] = useState(() =>
    Boolean(
      String(initialUrlParams.traceFrom || "").trim() &&
      String(initialUrlParams.traceTo || "").trim(),
    ),
  );
  const [traceToolPosition, setTraceToolPosition] = useState(() => {
    if (typeof window === "undefined") {
      return { left: 12, top: 74 };
    }

    return {
      left: Math.max(12, window.innerWidth - 372),
      top: 74,
    };
  });
  const [isTraceLegendMinimized, setIsTraceLegendMinimized] = useState(() => {
    try {
      return (
        JSON.parse(
          window.localStorage.getItem(TRACE_LEGEND_UI_STORAGE_KEY) || "{}",
        )?.isMinimized === true
      );
    } catch {
      return false;
    }
  });
  const [traceLegendPosition, setTraceLegendPosition] = useState(() => {
    if (typeof window === "undefined") {
      return { left: 12, top: 74 };
    }

    return {
      left: Math.max(12, window.innerWidth - 372),
      top: 74,
    };
  });
  const traceLegendDragRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startLeft: 0,
    startTop: 0,
  });
  const [traceStatusMessage, setTraceStatusMessage] = useState("");
  const [traceDbPaths, setTraceDbPaths] = useState([]);
  const [isTraceDbPathsLoading, setIsTraceDbPathsLoading] = useState(false);
  const [selectedTraceDbPathKey, setSelectedTraceDbPathKey] = useState(() =>
    String(initialUrlParams.tracePath || "").trim(),
  );
  const [traceSearchNonce, setTraceSearchNonce] = useState(0);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [isCompareModeOpen, setIsCompareModeOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [analyticsActiveTab, setAnalyticsActiveTab] = useState("health");
  const [analyticsWindowDays, setAnalyticsWindowDays] = useState(30);
  const [analyticsIncludeContracts, setAnalyticsIncludeContracts] =
    useState(false);
  const [analyticsCache, setAnalyticsCache] = useState({});
  const [analyticsNetworkCache, setAnalyticsNetworkCache] = useState({});
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");
  const [analyticsRefreshNonce, setAnalyticsRefreshNonce] = useState(0);
  const [compareTokenSymbol, setCompareTokenSymbol] = useState("");
  const [currentSnapshotStatus, setCurrentSnapshotStatus] = useState("");
  const [compareSnapshotStatus, setCompareSnapshotStatus] = useState("");
  const [tokenSnapshots, setTokenSnapshots] = useState(() => {
    try {
      const raw = window.localStorage.getItem(TOKEN_SNAPSHOTS_STORAGE_KEY);
      const parsed = JSON.parse(raw || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }

      return Object.entries(parsed).reduce((acc, [token, snapshot]) => {
        const normalizedSnapshot = normalizeTokenSnapshot(snapshot);
        if (normalizedSnapshot) {
          acc[token] = normalizedSnapshot;
        }
        return acc;
      }, {});
    } catch {
      return {};
    }
  });
  const [tokenSnapshotHistory, setTokenSnapshotHistory] = useState(() => {
    try {
      const raw = window.localStorage.getItem(
        TOKEN_SNAPSHOT_HISTORY_STORAGE_KEY,
      );
      const parsed = JSON.parse(raw || "{}");
      return normalizeTokenSnapshotHistory(parsed);
    } catch {
      return {};
    }
  });
  const [tokenAnalyticsTopMovers, setTokenAnalyticsTopMovers] = useState({});
  const [, setTokenAnalyticsTopMoversStatus] = useState("");
  const [isTokenTopMoversLoading, setIsTokenTopMoversLoading] = useState(false);
  const [topMoversHorizon, setTopMoversHorizon] = useState("7d");
  const [topMoversMode, setTopMoversMode] = useState("net");
  const [isExportPresetsOpen, setIsExportPresetsOpen] = useState(false);
  const [isMobileInspectOpen, setIsMobileInspectOpen] = useState(false);
  const [isTokenPickerOpen, setIsTokenPickerOpen] = useState(false);
  const [isInsightBarDismissed, setIsInsightBarDismissed] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const toastTimerRef = useRef(null);
  const mapLoaderShownAtRef = useRef(0);
  const mapLoadingPhaseShownAtRef = useRef(0);
  const {
    watchlist,
    watchlistedAddressSet,
    isWatchlisted,
    toggleWatchlist,
    removeFromWatchlist,
    walletAliases,
    setWalletAlias,
    recentSearches,
    addRecentSearch,
    investigations,
    markInvestigationDone,
    dismissInvestigations,
    featureTipsSeen,
    markFeatureTipSeen,
    recordVisitSnapshot,
    getLastVisitDelta,
  } = useWalletPersonalization();

  const showToast = useCallback((message) => {
    if (!message) return;
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage("");
    }, 2600);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return undefined;
    }

    const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleChange = (event) => {
      setIsMobileViewport(event.matches);
    };

    setIsMobileViewport(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  useEffect(() => {
    if (!isMobileViewport) {
      setIsMobileStatsOpen(false);
    }
  }, [isMobileViewport]);

  useEffect(() => {
    if (!isMobileViewport || !isMobileStatsOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsMobileStatsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileStatsOpen, isMobileViewport]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const updateViewportSize = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    updateViewportSize();
    window.addEventListener("resize", updateViewportSize);
    return () => window.removeEventListener("resize", updateViewportSize);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STATS_PANEL_STORAGE_KEY,
        String(isStatsCollapsed),
      );
    } catch {
      // Ignore storage access issues and fall back to in-memory state.
    }
  }, [isStatsCollapsed]);

  useEffect(() => {
    setIsGraphEnrichmentEnabled(false);
    setIsGraphEnrichmentLoading(false);
  }, [
    selectedTokenSymbol,
    isConnectionsView,
    activeGraphRootAddress,
    isGraphMaxModeEnabled,
  ]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TRACE_LEGEND_UI_STORAGE_KEY,
        JSON.stringify({
          left: traceLegendPosition.left,
          top: traceLegendPosition.top,
          isMinimized: isTraceLegendMinimized,
        }),
      );
    } catch {
      // Ignore storage access issues and keep the palette state in memory.
    }
  }, [isTraceLegendMinimized, traceLegendPosition]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TRACE_TOOL_UI_STORAGE_KEY,
        JSON.stringify({
          left: traceToolPosition.left,
          top: traceToolPosition.top,
        }),
      );
    } catch {
      // Ignore storage access issues and keep the palette state in memory.
    }
  }, [traceToolPosition]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const paletteWidth = isTraceLegendMinimized ? 280 : 360;
    const paletteHeight = isTraceLegendMinimized ? 110 : 340;
    const maxLeft = Math.max(12, window.innerWidth - paletteWidth - 12);
    const maxTop = Math.max(12, window.innerHeight - paletteHeight - 12);

    let storedPosition = null;
    try {
      const parsed = JSON.parse(
        window.localStorage.getItem(TRACE_LEGEND_UI_STORAGE_KEY) || "{}",
      );
      const left = Number(parsed?.left);
      const top = Number(parsed?.top);
      if (Number.isFinite(left) && Number.isFinite(top)) {
        storedPosition = { left, top };
      }
    } catch {
      storedPosition = null;
    }

    const nextPosition = storedPosition || { left: 12, top: 74 };
    setTraceLegendPosition({
      left: Math.min(Math.max(12, nextPosition.left), maxLeft),
      top: Math.min(Math.max(12, nextPosition.top), maxTop),
    });
  }, [isTraceLegendMinimized, isTraceToolOpen, traceDbPaths.length]);

  useEffect(() => {
    function clampTraceLegendPosition() {
      setTraceLegendPosition((current) => {
        const minWidth = isTraceLegendMinimized ? 260 : 380;
        const maxLeft = Math.max(12, window.innerWidth - minWidth - 12);
        const maxTop = Math.max(12, window.innerHeight - 84);
        return {
          left: Math.min(Math.max(12, current.left), maxLeft),
          top: Math.min(Math.max(12, current.top), maxTop),
        };
      });
    }

    window.addEventListener("resize", clampTraceLegendPosition);
    return () => window.removeEventListener("resize", clampTraceLegendPosition);
  }, [isTraceLegendMinimized]);

  const isTracePaletteDocked =
    viewportSize.width > 0 && viewportSize.width <= 768;

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    setTraceToolPosition({ left: 12, top: 74 });
  }, [isTraceToolOpen]);

  useEffect(() => {
    function clampTraceToolPosition() {
      setTraceToolPosition((current) => {
        const minWidth = 360;
        const minHeight = 420;
        const maxLeft = Math.max(12, window.innerWidth - minWidth - 12);
        const maxTop = Math.max(12, window.innerHeight - minHeight - 12);
        return {
          left: Math.min(Math.max(12, current.left), maxLeft),
          top: Math.min(Math.max(12, current.top), maxTop),
        };
      });
    }

    window.addEventListener("resize", clampTraceToolPosition);
    return () => window.removeEventListener("resize", clampTraceToolPosition);
  }, []);

  const handleTraceLegendPointerDown = useCallback(
    (event) => {
      if (event.button !== 0) return;
      if (event.target.closest?.("button, input, select, textarea, a, label")) {
        return;
      }

      const targetRect = event.currentTarget
        .closest(".map-trace-legend")
        ?.getBoundingClientRect();
      if (!targetRect) return;

      event.preventDefault();
      traceLegendDragRef.current = {
        active: true,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startLeft: traceLegendPosition.left,
        startTop: traceLegendPosition.top,
      };

      const handleMove = (moveEvent) => {
        if (!traceLegendDragRef.current.active) return;
        const deltaX = moveEvent.clientX - traceLegendDragRef.current.startX;
        const deltaY = moveEvent.clientY - traceLegendDragRef.current.startY;
        const panelWidth = isTraceLegendMinimized ? 260 : 380;
        const panelHeight = isTraceLegendMinimized ? 72 : 340;
        const nextLeft = Math.min(
          Math.max(12, traceLegendDragRef.current.startLeft + deltaX),
          Math.max(12, window.innerWidth - panelWidth - 12),
        );
        const nextTop = Math.min(
          Math.max(12, traceLegendDragRef.current.startTop + deltaY),
          Math.max(12, window.innerHeight - panelHeight - 12),
        );
        setTraceLegendPosition({ left: nextLeft, top: nextTop });
      };

      const handleUp = () => {
        traceLegendDragRef.current.active = false;
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleUp);
    },
    [isTraceLegendMinimized, traceLegendPosition.left, traceLegendPosition.top],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(COLOR_THEME_STORAGE_KEY, colorTheme);
    } catch {
      // Ignore storage access issues and fall back to in-memory state.
    }
  }, [colorTheme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TOKEN_SYMBOL_STORAGE_KEY,
        selectedTokenSymbol,
      );
    } catch {
      // Ignore storage access issues and keep token selection in memory.
    }
  }, [selectedTokenSymbol]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DENSITY_MODE_STORAGE_KEY, densityMode);
    } catch {
      // Ignore storage access issues and keep density mode in memory.
    }
  }, [densityMode]);

  useEffect(() => {
    if (!isOnboardingVisible) {
      try {
        window.localStorage.setItem(ONBOARDING_DISMISSED_STORAGE_KEY, "true");
      } catch {
        // Ignore storage access issues and keep onboarding in memory.
      }
    }
  }, [isOnboardingVisible]);

  useEffect(() => {
    try {
      window.localStorage.setItem(USER_SKILL_LEVEL_KEY, userSkillLevel);
    } catch {
      // Ignore storage access issues and keep skill level in memory.
    }
  }, [userSkillLevel]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DISCOVERY_HINTS_DISMISSED_KEY,
        String(discoveryHintsDismissed),
      );
    } catch {
      // Ignore storage access issues and keep discovery state in memory.
    }
  }, [discoveryHintsDismissed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SAVED_VIEWS_STORAGE_KEY,
        JSON.stringify(savedViews),
      );
    } catch {
      // Ignore storage issues and keep views in memory.
    }
  }, [savedViews]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TOKEN_SNAPSHOTS_STORAGE_KEY,
        JSON.stringify(tokenSnapshots),
      );
    } catch {
      // Ignore storage issues and keep snapshots in memory.
    }
  }, [tokenSnapshots]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TOKEN_SNAPSHOT_HISTORY_STORAGE_KEY,
        JSON.stringify(tokenSnapshotHistory),
      );
    } catch {
      // Ignore storage issues and keep snapshot history in memory.
    }
  }, [tokenSnapshotHistory]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FOCUS_MODE_STORAGE_KEY, String(isFocusMode));
    } catch {
      // Ignore storage access issues and keep focus mode in memory.
    }
  }, [isFocusMode]);

  const triggerMotionCue = useCallback((cue) => {
    if (!cue) return;
    if (motionCueTimerRef.current) {
      window.clearTimeout(motionCueTimerRef.current);
    }
    setActiveMotionCue(cue);
    motionCueTimerRef.current = window.setTimeout(() => {
      setActiveMotionCue("");
    }, 420);
  }, []);

  const urlStateOptions = useMemo(
    () => ({
      isConnectionsView,
      searchQuery,
      mapLensMode,
      activeLegendFilter: activeHolderTypeFilter,
      densityMode,
      locale,
      transactionDirFilter,
      transactionCounterpartyFilter,
      traceFromAddress: isLikelyWalletAddress(
        String(traceFromQuery || "").trim(),
      )
        ? String(traceFromQuery || "").trim()
        : String(traceFromNodeId || "").trim(),
      traceToAddress: isLikelyWalletAddress(String(traceToQuery || "").trim())
        ? String(traceToQuery || "").trim()
        : String(traceToNodeId || "").trim(),
      selectedTraceDbPathKey,
    }),
    [
      activeHolderTypeFilter,
      densityMode,
      isConnectionsView,
      locale,
      mapLensMode,
      selectedTraceDbPathKey,
      searchQuery,
      traceFromNodeId,
      traceFromQuery,
      traceToNodeId,
      traceToQuery,
      transactionCounterpartyFilter,
      transactionDirFilter,
    ],
  );

  useUrlState(
    selectedTokenSymbol,
    selectedNode,
    searchedRootAddress,
    urlStateOptions,
  );

  useEffect(() => {
    if (previousSelectedTokenSymbolRef.current === selectedTokenSymbol) {
      return;
    }

    previousSelectedTokenSymbolRef.current = selectedTokenSymbol;
    triggerMotionCue("token");
    setSearchQuery("");
    setSearchedRootAddress("");
    setIsConnectionsView(false);
    setActiveHolderTypeFilter("");
    setSelectedNode(null);
    setHoveredNode(null);
    setIsExportMenuOpen(false);
    setIsTransfersModalOpen(false);
    setOverallMaxGraphStats({ wallets: 0, connections: 0 });
    resetTransactionState();
  }, [resetTransactionState, selectedTokenSymbol, triggerMotionCue]);

  useTokenMetadataPolling({
    selectedTokenSymbol,
    setApiTokenInfo,
    setLastApiError,
    setPriceLastUpdatedAt,
  });

  useTokenTopMovers({
    selectedTokenSymbol,
    setIsTokenTopMoversLoading,
    setTokenAnalyticsTopMovers,
    setTokenAnalyticsTopMoversStatus,
  });

  const currentTokenTopMovers = useMemo(() => {
    const currentKey = String(selectedTokenSymbol || "").trim();
    if (!currentKey) return [];
    const byHorizon = tokenAnalyticsTopMovers[currentKey];
    if (!byHorizon) return [];
    const horizonData = byHorizon[topMoversHorizon] || [];
    const nodeLookup = new Map(
      (Array.isArray(summaryNodes) ? summaryNodes : [])
        .filter((node) => node?.id)
        .map((node) => [node.id, node]),
    );
    return horizonData
      .filter((mover) => {
        if (topMoversMode === "inflows") return mover.deltaBalance > 0;
        if (topMoversMode === "outflows") return mover.deltaBalance < 0;
        return true;
      })
      .map((mover) => {
        const customAlias = walletAliases?.[mover.address] || "";
        const graphNode = nodeLookup.get(mover.address);
        const systemLabel =
          mover.label ||
          graphNode?.systemLabel ||
          graphNode?.originalLabel ||
          "";
        return {
          ...mover,
          systemLabel,
          customAlias,
          label: customAlias || systemLabel || "",
          labelType: mover.labelType || graphNode?.labelType || null,
          labelSource: mover.labelSource || graphNode?.labelSource || null,
          labelConfidence:
            mover.labelConfidence ?? graphNode?.labelConfidence ?? null,
        };
      });
  }, [
    selectedTokenSymbol,
    summaryNodes,
    tokenAnalyticsTopMovers,
    topMoversHorizon,
    topMoversMode,
    walletAliases,
  ]);

  function isPotentialAddress(rawValue) {
    const value = String(rawValue || "").trim();
    return /^P[a-zA-Z0-9]{20,}$/.test(value);
  }

  function handleHeaderSearch(rawValue) {
    const value = String(rawValue || "").trim();

    if (!value) {
      setSearchQuery("");
      setSearchedRootAddress("");
      setIsConnectionsView(false);
      return;
    }

    addRecentSearch(value);

    if (isPotentialAddress(value)) {
      setIsTraceToolOpen(false);
      setSelectedTraceDbPathKey("");
      setTraceFromNodeId("");
      setTraceToNodeId("");
      setTraceFromQuery("");
      setTraceToQuery("");
      setTraceDbPaths([]);
      setTraceStatusMessage("");
      setSearchQuery("");
      setActiveHolderTypeFilter("");
      setHoveredNode(null);
      setSelectedNode(null);
      closeTransfersModal();
      setSearchedRootAddress(value);
      setIsConnectionsView(true);
      markInvestigationDone("exploreNetwork");
      triggerMotionCue("connections");
      return;
    }

    setSearchedRootAddress("");
    setIsConnectionsView(false);
    setSearchQuery(value);
  }

  function handleShowNodeConnections(nodeId) {
    const value = String(nodeId || "").trim();
    if (!value) return;

    setIsTraceToolOpen(false);
    setSelectedTraceDbPathKey("");
    setTraceFromNodeId("");
    setTraceToNodeId("");
    setTraceFromQuery("");
    setTraceToQuery("");
    setTraceDbPaths([]);
    setTraceStatusMessage("");
    setSearchQuery("");
    setActiveHolderTypeFilter("");
    setHoveredNode(null);
    setSelectedNode(null);
    closeTransfersModal();
    setSearchedRootAddress(value);
    setIsConnectionsView(true);
    markInvestigationDone("exploreNetwork");
    triggerMotionCue("connections");
  }

  function handleGoToInitialSoulGraph() {
    setSearchQuery("");
    setActiveHolderTypeFilter("");
    setHoveredNode(null);
    setSelectedNode(null);
    closeTransfersModal();
    setSearchedRootAddress("");
    setIsConnectionsView(false);
    setConnectionMinAmount("");
    setConnectionsGraphContext(null);
    setIsGraphMaxModeEnabled(false);
    setGraphEdgeLimit(MAPS_API_GRAPH_EDGE_LIMIT);
    setGraphNodeLimit(MAPS_API_GRAPH_NODE_LIMIT);
    setSelectedTokenSymbol(DEFAULT_MAPS_API_TOKEN_SYMBOL);
  }

  const handleRetryGraphLoad = useCallback(() => {
    setMapRefreshNonce((current) => current + 1);
    setMapDataStatus("Retrying graph request...");
  }, []);

  const handleResetConnectionMinimum = useCallback(() => {
    setConnectionMinAmount("");
  }, []);

  const connectionMinPresets = useMemo(
    () => [
      { label: "50k", value: "50000" },
      { label: "100k", value: "100000" },
      { label: "500k", value: "500000" },
      { label: "1M", value: "1000000" },
    ],
    [],
  );

  useEffect(() => {
    if (!isMobileViewport) {
      pendingMobileFitKeyRef.current = null;
      return;
    }

    const nextRootAddress = String(searchedRootAddress || "").trim();

    pendingMobileFitKeyRef.current = [
      selectedTokenSymbol,
      nextRootAddress || "token",
      activeHolderTypeFilter || "all-types",
      searchQuery || "all",
    ].join("::");
  }, [
    activeHolderTypeFilter,
    isMobileViewport,
    searchQuery,
    searchedRootAddress,
    selectedTokenSymbol,
  ]);

  useAvailableTokens({
    selectedTokenSymbol,
    setApiTokenSymbols,
    setAvailableTokenIconSymbols,
    setAvailableSaturnTokenSymbols,
    setLastApiError,
    setSelectedTokenSymbol,
    setTokenSelectorStatus,
  });

  const { trades: saturnTrades } = useSaturnTrades({
    enabled: !isFocusMode && !isSaturnBannerDismissed,
  });

  const selectedMockTokenData = useMemo(
    () => getMockTokenData(selectedTokenSymbol),
    [selectedTokenSymbol],
  );

  const availableTokenSymbols = useMemo(() => {
    if (isUsingMockApiFallback) {
      return [...new Set([selectedTokenSymbol, ...MOCK_TOKEN_SYMBOLS])];
    }

    if (apiTokenSymbols.length) {
      return apiTokenSymbols;
    }

    return selectedTokenSymbol ? [selectedTokenSymbol] : [];
  }, [apiTokenSymbols, isUsingMockApiFallback, selectedTokenSymbol]);

  const activeTokenInfo = useActiveTokenInfo({
    apiTokenInfo,
    isUsingMockApiFallback,
    liveTokenInfo,
    selectedMockTokenData,
    selectedTokenSymbol,
    trackedTokenQuotes,
    trackedTokenSupply,
  });

  useEffect(() => {
    if (!isMapLoading) return undefined;

    let timeoutId;
    const easeTarget = 92;

    function tickProgress() {
      setMapLoadingProgress((current) => {
        if (current >= easeTarget) {
          return current;
        }

        const step = Math.max(1, Math.round((easeTarget - current) * 0.09));
        return Math.min(easeTarget, current + step);
      });

      timeoutId = window.setTimeout(tickProgress, 170);
    }

    timeoutId = window.setTimeout(tickProgress, 170);
    return () => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [isMapLoading]);

  useEffect(() => {
    if (!isMapLoading) {
      setIsMapLoadingSlow(false);
      return undefined;
    }

    setIsMapLoadingSlow(false);

    const slowTimerId = window.setTimeout(() => {
      setIsMapLoadingSlow(true);
    }, MAP_LOADING_SLOW_THRESHOLD_MS);

    return () => {
      window.clearTimeout(slowTimerId);
    };
  }, [isMapLoading]);

  const mapLoadingPhaseTarget = useMemo(() => {
    const clampedProgress = Math.max(
      0,
      Math.min(100, Math.round(mapLoadingProgress)),
    );

    if (isMapLoadingReadyState) return "ready";
    if (clampedProgress < mapLoadingProfile.balancesMax) {
      return "balances";
    }
    if (
      mapLoadingProfile.showAddressPhase &&
      clampedProgress < mapLoadingProfile.addressesMax
    ) {
      return "addresses";
    }
    return "topology";
  }, [
    isMapLoadingReadyState,
    mapLoadingProfile.addressesMax,
    mapLoadingProfile.balancesMax,
    mapLoadingProfile.showAddressPhase,
    mapLoadingProgress,
  ]);
  useMapLoadingPhase({
    isMapLoaderVisible,
    mapLoadingDisplayedPhase,
    mapLoadingPhaseShownAtRef,
    mapLoadingPhaseTarget,
    mapLoadingProfile,
    setMapLoadingDisplayedPhase,
  });

  useEffect(() => {
    let delayTimeoutId;
    let holdTimeoutId;
    let hideTimeoutId;

    if (isMapLoading) {
      mapLoaderShownAtRef.current = Date.now();
      mapLoadingPhaseShownAtRef.current = Date.now();
      setIsMapLoadingReadyState(false);
      setIsMapLoaderExiting(false);
      setIsMapLoaderVisible(true);
      return undefined;
    }

    if (!isMapLoaderVisible) {
      return undefined;
    }

    const elapsedMs = Date.now() - mapLoaderShownAtRef.current;
    const remainingMinVisibleMs = Math.max(
      0,
      mapLoadingProfile.minVisibleMs - elapsedMs,
    );

    delayTimeoutId = window.setTimeout(() => {
      setMapLoadingProgress(100);
      setIsMapLoadingReadyState(true);
      holdTimeoutId = window.setTimeout(() => {
        setIsMapLoaderExiting(true);
        hideTimeoutId = window.setTimeout(() => {
          setIsMapLoaderVisible(false);
          setIsMapLoaderExiting(false);
          setIsMapLoadingReadyState(false);
          setMapLoadingProgress(0);
          setMapLoadingEvidence({ wallets: null, links: null });
        }, MAP_LOADING_EXIT_MS);
      }, MAP_LOADING_COMPLETE_HOLD_MS);
    }, remainingMinVisibleMs);

    return () => {
      if (delayTimeoutId) window.clearTimeout(delayTimeoutId);
      if (holdTimeoutId) window.clearTimeout(holdTimeoutId);
      if (hideTimeoutId) window.clearTimeout(hideTimeoutId);
    };
  }, [isMapLoaderVisible, isMapLoading, mapLoadingProfile.minVisibleMs]);

  useTokenGraphLoader({
    activeGraphRootAddress,
    activeTokenInfo,
    apiTokenInfo,
    graphEdgeLimit,
    graphNodeLimit,
    isConnectionsView,
    isGraphEnrichmentEnabled,
    isGraphMaxModeEnabled,
    mapRefreshNonce,
    searchedRootAddress,
    selectedMockTokenData,
    selectedTokenSymbol,
    setConnectionsGraphContext,
    setHoveredNode,
    setIsGraphEnrichmentEnabled,
    setIsGraphEnrichmentLoading,
    setIsMapLoading,
    setIsMapLoadingReadyState,
    setIsUsingMockApiFallback,
    setLastApiError,
    setMapDataStatus,
    setMapLinks,
    setMapLoadingDisplayedPhase,
    setMapLoadingEvidence,
    setMapLoadingProfile,
    setMapLoadingProgress,
    setMapNodes,
    setOverallMaxGraphStats,
    setSelectedNode,
    setSummaryNodes,
    setTokenSelectorStatus,
    setTrackedTokenSupply,
  });

  useSoulPricePolling({
    setLiveTokenInfo,
    setPriceLastUpdatedAt,
  });

  useTrackedTokenPrice({
    selectedTokenSymbol,
    setPriceLastUpdatedAt,
    setTrackedTokenQuotes,
  });

  useSyncStatusPolling({
    onDetectedCountry: reportDetectedCountry,
    setBlockSyncHeight,
    setBlockSyncTargetHeight,
    setBlockSyncUpdatedAt,
    setLastApiError,
  });

  useEffect(() => {
    if (!isConnectionsView || !connectionsGraphContext) return;

    const minimumAmount = normalizeAmount(connectionMinAmount);
    const filteredGraph = buildConnectionsGraphFromConnections(
      connectionsGraphContext.items,
      connectionsGraphContext.rootAddress,
      connectionsGraphContext.fallbackGraph,
      connectionsGraphContext.currentSupply,
      minimumAmount,
    );

    if (filteredGraph && Array.isArray(filteredGraph.nodes)) {
      setIsUsingMockApiFallback(false);
      setMapNodes(filteredGraph.nodes);
      setSummaryNodes(filteredGraph.nodes);
      setMapLinks(filteredGraph.links);
      setMapLoadingEvidence({
        wallets: filteredGraph.nodes.length,
        links: Array.isArray(filteredGraph.links)
          ? filteredGraph.links.length
          : 0,
      });
      setTrackedTokenSupply(filteredGraph.totalValue || 0);
      setMapDataStatus(
        minimumAmount > 0
          ? `Live graph loaded for ${shortenAddress(connectionsGraphContext.rootAddress)} [connections filtered by balance >= ${fmtTokenAmount(minimumAmount)} ${activeTokenInfo.name}]`
          : `Live graph loaded for ${shortenAddress(connectionsGraphContext.rootAddress)} [connections-phase:table]`,
      );
      return;
    }

    if (minimumAmount > 0) {
      setIsUsingMockApiFallback(false);
      setMapNodes([]);
      setSummaryNodes([]);
      setMapLinks([]);
      setMapLoadingEvidence({ wallets: 0, links: 0 });
      setTrackedTokenSupply(0);
      setMapDataStatus(
        `No connections meet the minimum balance of ${fmtTokenAmount(minimumAmount)} ${activeTokenInfo.name}.`,
      );
    }
  }, [
    activeTokenInfo.name,
    connectionMinAmount,
    connectionsGraphContext,
    isConnectionsView,
  ]);

  const applyAliasesToNodes = useCallback(
    (nodesList) => {
      if (!Array.isArray(nodesList) || !nodesList.length) return nodesList;
      return nodesList.map((node) => {
        const alias = walletAliases?.[node.id];
        const systemLabel =
          node.systemLabel !== undefined
            ? node.systemLabel
            : node.originalLabel || "";
        if (!alias) {
          return node.systemLabel === systemLabel
            ? node
            : { ...node, systemLabel };
        }
        return {
          ...node,
          systemLabel,
          originalLabel: node.originalLabel || node.label,
          customAlias: alias,
          label: alias,
        };
      });
    },
    [walletAliases],
  );

  const displayNodes = useMemo(
    () =>
      applyAliasesToNodes(
        applyCurrentSupplyToNodes(mapNodes, activeTokenInfo.currentSupply),
      ),
    [applyAliasesToNodes, mapNodes, activeTokenInfo.currentSupply],
  );
  const displaySummaryNodes = useMemo(
    () =>
      applyAliasesToNodes(
        applyCurrentSupplyToNodes(summaryNodes, activeTokenInfo.currentSupply),
      ),
    [applyAliasesToNodes, summaryNodes, activeTokenInfo.currentSupply],
  );
  const shouldUseSummaryNodesForLegendScope =
    !isConnectionsView && !String(activeGraphRootAddress || "").trim();
  const legendScopeNodes = shouldUseSummaryNodesForLegendScope
    ? displaySummaryNodes
    : displayNodes;
  const maxModeScopeGraph = useMemo(
    () => ({
      nodes: legendScopeNodes,
      links: mapLinks,
    }),
    [legendScopeNodes, mapLinks],
  );

  const isTokenGraphMaxModeActive =
    isGraphMaxModeEnabled &&
    !isConnectionsView &&
    !String(activeGraphRootAddress || "").trim();
  // In max mode during normal token view, use summary nodes to show all wallets
  const maxModeNodeSource = useMemo(() => {
    if (!isTokenGraphMaxModeActive || !shouldUseSummaryNodesForLegendScope) {
      return displayNodes;
    }
    return displaySummaryNodes;
  }, [
    isTokenGraphMaxModeActive,
    shouldUseSummaryNodesForLegendScope,
    displaySummaryNodes,
    displayNodes,
  ]);

  // For max mode, gather all edges that connect nodes in the summary pool
  const maxModeLinks = useMemo(() => {
    if (!isTokenGraphMaxModeActive || !shouldUseSummaryNodesForLegendScope) {
      return mapLinks;
    }
    const maxModeNodeIds = new Set(maxModeNodeSource.map((n) => n.id));
    return mapLinks.filter(
      (link) =>
        maxModeNodeIds.has(getLinkEndpointId(link?.source)) &&
        maxModeNodeIds.has(getLinkEndpointId(link?.target)),
    );
  }, [
    isTokenGraphMaxModeActive,
    shouldUseSummaryNodesForLegendScope,
    maxModeNodeSource,
    mapLinks,
  ]);
  const effectiveGraphNodeLimit = isTokenGraphMaxModeActive
    ? maxModeNodeSource.length
    : graphNodeLimit;
  const effectiveGraphEdgeLimit = isTokenGraphMaxModeActive
    ? maxModeLinks.length
    : graphEdgeLimit;

  const limitedDisplayGraph = useMemo(
    () =>
      limitGraphForDisplay(
        isTokenGraphMaxModeActive ? maxModeNodeSource : displayNodes,
        isTokenGraphMaxModeActive ? maxModeLinks : mapLinks,
        effectiveGraphNodeLimit,
        effectiveGraphEdgeLimit,
        activeGraphRootAddress,
      ),
    [
      activeGraphRootAddress,
      displayNodes,
      effectiveGraphEdgeLimit,
      effectiveGraphNodeLimit,
      isTokenGraphMaxModeActive,
      mapLinks,
      maxModeLinks,
      maxModeNodeSource,
    ],
  );

  // Spotlight filtering dims non-matching nodes in place so graph positions and links stay stable
  const legendScopedDisplayGraph = limitedDisplayGraph;

  const filteredNodes = useMemo(() => {
    const typeFilteredNodes = legendScopedDisplayGraph.nodes;

    if (!searchQuery) return typeFilteredNodes;

    const q = searchQuery.toLowerCase();
    return typeFilteredNodes.filter(
      (h) =>
        h.id.toLowerCase().includes(q) ||
        h.label.toLowerCase().includes(q) ||
        h.shortAddr.toLowerCase().includes(q),
    );
  }, [searchQuery, legendScopedDisplayGraph.nodes]);

  const filteredLinks = useMemo(() => {
    const ids = new Set(filteredNodes.map((n) => n.id));
    return legendScopedDisplayGraph.links.filter(
      (link) =>
        ids.has(getLinkEndpointId(link.source)) &&
        ids.has(getLinkEndpointId(link.target)),
    );
  }, [filteredNodes, legendScopedDisplayGraph.links]);

  const nodeById = useMemo(
    () =>
      new Map(
        legendScopedDisplayGraph.nodes.map((holder) => [holder.id, holder]),
      ),
    [legendScopedDisplayGraph.nodes],
  );

  useEffect(() => {
    if (!initialNodeIdFromUrlRef.current) return;
    const node = nodeById.get(initialNodeIdFromUrlRef.current);
    if (node) {
      setSelectedNode(node);
      initialNodeIdFromUrlRef.current = null;
      const { dir, counterparty } = initialTransactionFiltersFromUrlRef.current;
      if (dir) setTransactionDirFilter(dir);
      if (counterparty) setTransactionCounterpartyFilter(counterparty);
    }
  }, [nodeById, setTransactionCounterpartyFilter, setTransactionDirFilter]);

  const resolvedSelectedNode = selectedNode
    ? nodeById.get(selectedNode.id) || selectedNode
    : null;

  function buildTraceOptionLabel(node) {
    const primaryLabel = String(
      node?.label || node?.shortAddr || node?.id || "",
    );
    const secondaryLabel = String(node?.shortAddr || node?.id || "");

    if (!secondaryLabel || secondaryLabel === primaryLabel) {
      return primaryLabel;
    }

    return `${primaryLabel} - ${secondaryLabel}`;
  }

  const buildTraceSearchOptions = useCallback(
    (query, selectedId) => {
      const normalizedQuery = String(query || "")
        .trim()
        .toLowerCase();
      const matchedNodes = normalizedQuery
        ? filteredNodes.filter((node) => {
            const id = String(node?.id || "").toLowerCase();
            const label = String(node?.label || "").toLowerCase();
            const shortAddr = String(node?.shortAddr || "").toLowerCase();
            return (
              id.includes(normalizedQuery) ||
              label.includes(normalizedQuery) ||
              shortAddr.includes(normalizedQuery)
            );
          })
        : filteredNodes;

      const limitedNodes = matchedNodes.slice(0, 160);
      if (!selectedId || limitedNodes.some((node) => node.id === selectedId)) {
        return limitedNodes;
      }

      const selectedNode = filteredNodes.find((node) => node.id === selectedId);
      if (!selectedNode) {
        return limitedNodes;
      }

      return [selectedNode, ...limitedNodes].slice(0, 160);
    },
    [filteredNodes],
  );

  const traceFromOptions = useMemo(
    () => buildTraceSearchOptions(traceFromQuery, traceFromNodeId),
    [buildTraceSearchOptions, traceFromNodeId, traceFromQuery],
  );

  const traceToOptions = useMemo(
    () => buildTraceSearchOptions(traceToQuery, traceToNodeId),
    [buildTraceSearchOptions, traceToNodeId, traceToQuery],
  );

  const traceFromAddress = useMemo(() => {
    const typed = String(traceFromQuery || "").trim();
    if (isLikelyWalletAddress(typed)) return typed;
    const selected = String(traceFromNodeId || "").trim();
    if (selected) return selected;
    return "";
  }, [traceFromNodeId, traceFromQuery]);

  const traceToAddress = useMemo(() => {
    const typed = String(traceToQuery || "").trim();
    if (isLikelyWalletAddress(typed)) return typed;
    const selected = String(traceToNodeId || "").trim();
    if (selected) return selected;
    return "";
  }, [traceToNodeId, traceToQuery]);

  const isTraceSearchReady = useMemo(
    () =>
      Boolean(
        traceFromAddress &&
        traceToAddress &&
        traceFromAddress !== traceToAddress,
      ),
    [traceFromAddress, traceToAddress],
  );

  function handleTraceToolSubmit(event) {
    event.preventDefault();

    if (!traceFromAddress || !traceToAddress) {
      setTraceDbPaths([]);
      setTraceStatusMessage("Enter or select both wallets to trace.");
      return;
    }

    if (traceFromAddress === traceToAddress) {
      setTraceDbPaths([]);
      setTraceStatusMessage("Enter two different wallet addresses to trace.");
      return;
    }

    setTraceStatusMessage("Searching database paths...");
    setSelectedTraceDbPathKey("");
    setTraceSearchNonce((current) => current + 1);
  }

  function handleShowTraceDbPath(nodePath) {
    const normalizedPath = Array.isArray(nodePath)
      ? nodePath.map((nodeId) => String(nodeId || "").trim()).filter(Boolean)
      : [];

    if (normalizedPath.length < 2) {
      setSelectedTraceDbPathKey("");
      return;
    }

    setSearchedRootAddress("");
    setIsConnectionsView(false);
    setConnectionsGraphContext(null);
    setConnectionMinAmount("");
    setSelectedTraceDbPathKey(normalizedPath.join("->"));
  }

  function handleShowAllTraceDbPaths() {
    setSelectedTraceDbPathKey("");
  }

  const canShowSelectedNodeConnections = useMemo(() => {
    if (!resolvedSelectedNode?.id) return false;
    if (resolvedSelectedNode.id === activeGraphRootAddress) return false;
    return true;
  }, [activeGraphRootAddress, resolvedSelectedNode]);

  function handleGraphSettingsApply(nextSettings) {
    const useMaxMode = nextSettings?.useMaxMode === true;

    setIsGraphMaxModeEnabled(useMaxMode);

    if (useMaxMode) {
      return;
    }

    setGraphEdgeLimit(
      normalizePositiveInteger(
        nextSettings?.edgeLimit,
        MAPS_API_GRAPH_EDGE_LIMIT,
      ),
    );
    setGraphNodeLimit(
      normalizePositiveInteger(
        nextSettings?.nodeLimit,
        MAPS_API_GRAPH_NODE_LIMIT,
      ),
    );
  }

  useEffect(() => {
    if (!isMobileViewport) return;
    if (isMapLoading) return;
    if (!filteredNodes.length) return;
    if (!bubbleMapActionsRef.current?.fitToView) return;
    if (!pendingMobileFitKeyRef.current) return;

    const frameId = window.requestAnimationFrame(() => {
      bubbleMapActionsRef.current?.fitToView?.();
      pendingMobileFitKeyRef.current = null;
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [
    filteredLinks.length,
    filteredNodes.length,
    isMapLoading,
    isMobileViewport,
  ]);

  useSelectedNodeTransactions({
    activeTokenInfo,
    selectedNode,
    selectedTokenSymbol,
    setIsSelectedNodeTransactionsLoading,
    setLastApiError,
    setSelectedNodeApiTransactions,
    setSelectedNodeApiTransactionsError,
    setSelectedNodeApiTransactionsTotal,
    transactionCounterpartyFilter,
    transactionDirFilter,
    transactionEventKindFilter,
    transactionIncludeGasFees,
    transactionEndTime,
    transactionMaxAmount,
    transactionMaxUsd,
    transactionMinAmount,
    transactionMinUsd,
    transactionPage,
    transactionSortBy,
    transactionSortDirection,
    transactionStartTime,
  });

  useEffect(() => {
    setTransactionPage(0);
  }, [
    selectedNode?.id,
    setTransactionPage,
    selectedTokenSymbol,
    transactionDirFilter,
    transactionEventKindFilter,
    transactionIncludeGasFees,
    transactionCounterpartyFilter,
    transactionStartTime,
    transactionEndTime,
    transactionMinAmount,
    transactionMaxAmount,
    transactionMinUsd,
    transactionMaxUsd,
  ]);

  const fallbackSelectedNodeTransfers = useMemo(() => {
    if (!selectedNode) return [];
    return mapLinks
      .filter(
        (link) =>
          link.source === selectedNode.id || link.target === selectedNode.id,
      )
      .map((link, index) => {
        const isOutgoing = link.source === selectedNode.id;
        const counterpartId = isOutgoing ? link.target : link.source;
        const counterpartNode = nodeById.get(counterpartId);
        const timestamp = Date.now() - index * 11 * 60 * 1000;
        const amount = Math.max(
          0,
          Number(link.transactionVolume ?? 0) * (isOutgoing ? 1 : 0.92),
        );

        return {
          id: `${link.source}-${link.target}-${index}`,
          direction: isOutgoing ? "To" : "From",
          counterpartLabel:
            counterpartNode?.label ||
            counterpartNode?.shortAddr ||
            counterpartId,
          counterpartAddress: counterpartId,
          counterpartAddr: counterpartNode?.shortAddr || counterpartId,
          token: activeTokenInfo.name,
          amount,
          usd: amount * Number(activeTokenInfo.price),
          sentTransactions: Number(link.sentTransactions ?? 0),
          receivedTransactions: Number(link.receivedTransactions ?? 0),
          transactionHash: link.transactionHash || "N/A",
          timestamp,
          timeUtc: formatUtcDateTime(timestamp),
          timeInputValue: toUtcDateTimeInputValue(timestamp),
        };
      })
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [
    selectedNode,
    mapLinks,
    nodeById,
    activeTokenInfo.name,
    activeTokenInfo.price,
  ]);

  const selectedNodeTransfers = useSelectedNodeTransfers({
    activeTokenInfo,
    fallbackSelectedNodeTransfers,
    nodeById,
    selectedNode,
    selectedNodeApiTransactions,
    selectedNodeApiTransactionsError,
  });

  const filteredTransactions = useFilteredTransactions({
    selectedNode,
    selectedNodeApiTransactionsError,
    selectedNodeTransfers,
    transactionCounterpartyFilter,
    transactionDirFilter,
    transactionEventKindFilter,
    transactionIncludeGasFees,
    transactionEndTime,
    transactionMaxAmount,
    transactionMaxUsd,
    transactionMinAmount,
    transactionMinUsd,
    transactionSortBy,
    transactionSortDirection,
    transactionStartTime,
  });

  const TRANSACTIONS_PER_PAGE = 100;
  const isUsingApiTransactions =
    Boolean(selectedNode?.id) && !selectedNodeApiTransactionsError;
  const totalTransactionCount = isUsingApiTransactions
    ? selectedNodeApiTransactionsTotal
    : filteredTransactions.length;
  const transactionPageCount = Math.max(
    1,
    Math.ceil(totalTransactionCount / TRANSACTIONS_PER_PAGE),
  );
  const pagedTransactions = isUsingApiTransactions
    ? filteredTransactions
    : filteredTransactions.slice(
        transactionPage * TRANSACTIONS_PER_PAGE,
        (transactionPage + 1) * TRANSACTIONS_PER_PAGE,
      );

  const hasDirFilter = transactionDirFilter !== "all";
  const hasCounterpartyFilter = Boolean(transactionCounterpartyFilter.trim());
  const hasTimeFilter = Boolean(transactionStartTime || transactionEndTime);
  const hasAmountFilter = Boolean(transactionMinAmount || transactionMaxAmount);
  const hasUsdFilter = Boolean(transactionMinUsd || transactionMaxUsd);

  const resetAllTransactionFilters = useCallback(() => {
    resetTransactionState();
  }, [resetTransactionState]);

  const closeTransfersModal = useCallback(() => {
    setIsExportMenuOpen(false);
    setIsTransfersModalOpen(false);
    resetAllTransactionFilters();
  }, [resetAllTransactionFilters]);

  const handleClearConnections = useCallback(() => {
    setSearchQuery("");
    setActiveHolderTypeFilter("");
    setHoveredNode(null);
    setSelectedNode(null);
    closeTransfersModal();
    setSearchedRootAddress("");
    setIsConnectionsView(false);
    setConnectionMinAmount("");
    setConnectionsGraphContext(null);
  }, [closeTransfersModal]);

  useEffect(() => {
    const initialRootAddress = String(
      initialRootAddressFromUrlRef.current || "",
    ).trim();
    const hasInitialTracePair =
      Boolean(String(initialUrlParams.traceFrom || "").trim()) &&
      Boolean(String(initialUrlParams.traceTo || "").trim());
    if (!initialRootAddress) return;
    if (hasInitialTracePair) {
      initialRootAddressFromUrlRef.current = null;
      return;
    }

    setSearchQuery("");
    setIsTraceToolOpen(false);
    setSelectedTraceDbPathKey("");
    setTraceFromNodeId("");
    setTraceToNodeId("");
    setTraceFromQuery("");
    setTraceToQuery("");
    setTraceDbPaths([]);
    setTraceStatusMessage("");
    setActiveHolderTypeFilter("");
    setHoveredNode(null);
    setSelectedNode(null);
    closeTransfersModal();
    setSearchedRootAddress(initialRootAddress);
    setIsConnectionsView(true);

    initialRootAddressFromUrlRef.current = null;
  }, [
    closeTransfersModal,
    initialUrlParams.traceFrom,
    initialUrlParams.traceTo,
  ]);

  function handleTransactionSortToggle(nextSortBy) {
    if (nextSortBy !== "amount" && nextSortBy !== "time") return;
    setTransactionPage(0);
    setTransactionSortBy((currentSortBy) => {
      if (currentSortBy !== nextSortBy) {
        setTransactionSortDirection("asc");
        return nextSortBy;
      }

      setTransactionSortDirection((currentDirection) =>
        currentDirection === "asc" ? "desc" : "asc",
      );
      return currentSortBy;
    });
  }

  async function buildExportRows() {
    if (
      !isUsingApiTransactions ||
      selectedNodeApiTransactionsError ||
      !selectedNode?.id
    ) {
      return toTransactionExportRows(filteredTransactions);
    }

    const apiFilters = buildTransactionApiFilters({
      direction: transactionDirFilter,
      eventKind: transactionEventKindFilter,
      includeGasFees: transactionIncludeGasFees,
      counterparty: transactionCounterpartyFilter,
      startTime: transactionStartTime,
      endTime: transactionEndTime,
      minAmount: transactionMinAmount,
      maxAmount: transactionMaxAmount,
      minUsd: transactionMinUsd,
      maxUsd: transactionMaxUsd,
      usdPrice: activeTokenInfo.price,
      sortBy: transactionSortBy,
      sortDirection: transactionSortDirection,
    });

    const pageSize = 100;
    const firstPage = await fetchTransactionsPageForAddressFromApi(
      MAPS_API_BASE_URL,
      MAPS_API_REQUEST_TIMEOUT_MS,
      selectedNode.id,
      selectedTokenSymbol,
      {
        page: 1,
        pageSize,
        filters: apiFilters,
      },
    );

    const allItems = Array.isArray(firstPage.items) ? [...firstPage.items] : [];
    const total = Number(firstPage.total);
    const totalPages =
      Number.isFinite(total) && total > 0 ? Math.ceil(total / pageSize) : 1;

    for (let page = 2; page <= totalPages; page += 1) {
      const pageData = await fetchTransactionsPageForAddressFromApi(
        MAPS_API_BASE_URL,
        MAPS_API_REQUEST_TIMEOUT_MS,
        selectedNode.id,
        selectedTokenSymbol,
        {
          page,
          pageSize,
          filters: apiFilters,
        },
      );
      if (Array.isArray(pageData.items) && pageData.items.length) {
        allItems.push(...pageData.items);
      }
    }

    const exportedTransactions = allItems.map((transaction, index) =>
      mapApiTransaction(transaction, index, {
        walletId: selectedNode.id,
        nodeById,
        tokenName: activeTokenInfo.name,
        tokenPrice: activeTokenInfo.price,
      }),
    );

    return toTransactionExportRows(exportedTransactions);
  }

  function scheduleExportStatusClear(delayMs) {
    if (exportStatusTimeoutRef.current) {
      window.clearTimeout(exportStatusTimeoutRef.current);
    }
    exportStatusTimeoutRef.current = window.setTimeout(() => {
      setTransactionsExportStatus("");
    }, delayMs);
  }

  async function exportTransactions(format) {
    if (isTransactionsExporting) {
      return;
    }

    let rows;
    setIsTransactionsExporting(true);
    setTransactionsExportStatus("Exporting transactions...");

    try {
      rows = await buildExportRows();
    } catch (error) {
      setLastApiError(
        buildApiErrorRecord(error, "transactions", "Transaction export failed"),
      );
      setTransactionsExportStatus(
        isTokenNotFoundError(error)
          ? buildTokenNotFoundStatus(selectedTokenSymbol, error)
          : "Export failed. Please try again.",
      );
      setIsExportMenuOpen(false);
      setIsTransactionsExporting(false);
      scheduleExportStatusClear(3000);
      return;
    }

    try {
      if (format === "json") {
        downloadBlobFile(
          JSON.stringify(rows, null, 2),
          "application/json;charset=utf-8",
          makeExportFileName(selectedNode, "json"),
        );
      } else if (format === "csv" || format === "excel") {
        downloadBlobFile(
          transactionExportRowsToCsv(rows),
          "text/csv;charset=utf-8",
          makeExportFileName(selectedNode, "csv"),
        );
      } else {
        setTransactionsExportStatus("");
        return;
      }

      setTransactionsExportStatus(
        `Export complete (${Number(rows.length || 0).toLocaleString()} rows).`,
      );
      setIsExportMenuOpen(false);
      scheduleExportStatusClear(2200);
    } catch (error) {
      setLastApiError(
        buildApiErrorRecord(error, "transactions", "Transaction export failed"),
      );
      setTransactionsExportStatus("Export failed. Please try again.");
      setIsExportMenuOpen(false);
      scheduleExportStatusClear(3000);
    } finally {
      setIsTransactionsExporting(false);
    }
  }

  const currentSupplyBase = Number(activeTokenInfo.currentSupply) || 0;

  const loadingThemeStyle = useMemo(() => {
    const chainLabel = String(activeTokenInfo.chain || "unknown").trim();
    const toneKey = `${selectedTokenSymbol}:${chainLabel}`;
    const hue = hashToHue(toneKey);
    const rgb = hslToRgbString(hue, 78, colorTheme === "light" ? 50 : 60);

    const chainLower = chainLabel.toLowerCase();
    const pulseDuration = chainLower.includes("main")
      ? "1.05s"
      : chainLower.includes("neo")
        ? "1.22s"
        : chainLower.includes("eth")
          ? "1.38s"
          : "1.18s";

    return {
      "--loading-network-rgb": rgb,
      "--loading-node-pulse-duration": pulseDuration,
      "--loading-link-draw-duration": "1.65s",
    };
  }, [activeTokenInfo.chain, colorTheme, selectedTokenSymbol]);

  useEffect(() => {
    if (!selectedNode) {
      setIsTransfersModalOpen(false);
      setCopiedAddress(null);
      setCopiedTxHash(null);
      setIsExportMenuOpen(false);
      setIsTransactionsExporting(false);
      setTransactionsExportStatus("");
      resetTransactionState();
    }
  }, [resetTransactionState, selectedNode]);

  useEffect(() => {
    return () => {
      if (exportStatusTimeoutRef.current) {
        window.clearTimeout(exportStatusTimeoutRef.current);
      }
    };
  }, []);

  useSelectedNodeActivity({
    selectedNode,
    selectedNodeActivityCacheRef,
    selectedTokenSymbol,
    setIsSelectedNodeActivityLoading,
    setLastApiError,
    setSelectedNodeSparkline,
  });

  useSelectedNodeIntel({
    selectedNode: resolvedSelectedNode,
    selectedNodeIntelCacheRef,
    selectedTokenSymbol,
    setIsSelectedNodeIntelLoading,
    setSelectedNodeIntel,
  });

  const clearActiveContext = useCallback(() => {
    if (isCommandPaletteOpen) {
      setIsCommandPaletteOpen(false);
      return true;
    }
    if (isSavedViewsOpen) {
      setIsSavedViewsOpen(false);
      return true;
    }
    if (isTraceToolOpen) {
      setIsTraceToolOpen(false);
      return true;
    }
    if (isCompareModeOpen) {
      setIsCompareModeOpen(false);
      return true;
    }
    if (isAnalyticsOpen) {
      setIsAnalyticsOpen(false);
      return true;
    }
    if (isDiagnosticsOpen) {
      setIsDiagnosticsOpen(false);
      return true;
    }
    if (isExportPresetsOpen) {
      setIsExportPresetsOpen(false);
      return true;
    }
    if (isMobileInspectOpen) {
      setIsMobileInspectOpen(false);
      return true;
    }
    if (isOnboardingVisible) {
      setIsOnboardingVisible(false);
      return true;
    }
    if (isExportMenuOpen) {
      setIsExportMenuOpen(false);
      return true;
    }
    if (isTransfersModalOpen) {
      closeTransfersModal();
      return true;
    }
    if (selectedNode) {
      setSelectedNode(null);
      return true;
    }

    return false;
  }, [
    closeTransfersModal,
    isAnalyticsOpen,
    isCommandPaletteOpen,
    isCompareModeOpen,
    isDiagnosticsOpen,
    isExportMenuOpen,
    isExportPresetsOpen,
    isMobileInspectOpen,
    isOnboardingVisible,
    isSavedViewsOpen,
    isTraceToolOpen,
    isTransfersModalOpen,
    selectedNode,
  ]);

  async function copyTextToClipboard(value) {
    if (!value) return false;
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = value;
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        return document.execCommand("copy");
      } finally {
        document.body.removeChild(textArea);
      }
    }
  }

  async function handleCopyAddress(address) {
    const copied = await copyTextToClipboard(address);
    if (!copied) return;
    setCopiedAddress(address);
    showToast("Address copied to clipboard");
    window.setTimeout(() => setCopiedAddress(null), 1400);
  }

  const handleSelectAndFocusNode = useCallback(
    (node) => {
      setSelectedNode(node || null);
      if (isMobileViewport && node) {
        setIsMobileStatsOpen(false);
      }
      if (node?.id) {
        markInvestigationDone("inspectWhale");
        bubbleMapActionsRef.current?.focusNodeById?.(node.id);
      }
    },
    [isMobileViewport, markInvestigationDone],
  );

  const currentAnalyticsCacheKey = `${String(selectedTokenSymbol || "").trim().toUpperCase()}:${analyticsWindowDays}`;
  const currentAnalyticsData = analyticsCache[currentAnalyticsCacheKey] || null;
  const currentNetworkCacheKey = `${String(selectedTokenSymbol || "").trim().toUpperCase()}:${analyticsIncludeContracts ? "all" : "p2k"}`;
  const currentAnalyticsNetworkData =
    analyticsNetworkCache[currentNetworkCacheKey] || null;
  const statsPanelAnalyticsSummary = useMemo(() => {
    const tokenKey = String(selectedTokenSymbol || "").trim().toUpperCase();
    return (
      analyticsCache[`${tokenKey}:30`] ||
      analyticsCache[`${tokenKey}:${analyticsWindowDays}`] ||
      null
    );
  }, [analyticsCache, analyticsWindowDays, selectedTokenSymbol]);

  useEffect(() => {
    const tokenKey = String(selectedTokenSymbol || "").trim().toUpperCase();
    if (!isAnalyticsOpen || !tokenKey) return undefined;

    let isCancelled = false;
    const cacheKey = `${tokenKey}:${analyticsWindowDays}`;
    const networkCacheKey = `${tokenKey}:${analyticsIncludeContracts ? "all" : "p2k"}`;
    setIsAnalyticsLoading(true);
    setAnalyticsError("");

    Promise.allSettled([
      fetchTokenHealthAnalytics(
        MAPS_API_BASE_URL,
        MAPS_API_REQUEST_TIMEOUT_MS,
        tokenKey,
        analyticsWindowDays,
      ),
      fetchTokenFlowAnalytics(
        MAPS_API_BASE_URL,
        MAPS_API_REQUEST_TIMEOUT_MS,
        tokenKey,
        analyticsWindowDays,
        30,
      ),
      fetchTokenNetworkAnalytics(
        MAPS_API_BASE_URL,
        MAPS_API_REQUEST_TIMEOUT_MS,
        tokenKey,
        { includeContracts: analyticsIncludeContracts, limit: 15 },
      ),
    ]).then(([healthOutcome, flowsOutcome, networkOutcome]) => {
      if (isCancelled) return;

      const health =
        healthOutcome.status === "fulfilled" ? healthOutcome.value : null;
      const flows =
        flowsOutcome.status === "fulfilled" ? flowsOutcome.value : null;
      const network =
        networkOutcome.status === "fulfilled" ? networkOutcome.value : null;

      if (health || flows) {
        setAnalyticsCache((prev) => ({
          ...prev,
          [cacheKey]: {
            health: health || prev[cacheKey]?.health || null,
            flows: flows || prev[cacheKey]?.flows || null,
          },
        }));
      }

      if (network) {
        setAnalyticsNetworkCache((prev) => ({
          ...prev,
          [networkCacheKey]: network,
        }));
      }

      if (!health && !flows && !network) {
        const firstReason =
          healthOutcome.status === "rejected"
            ? healthOutcome.reason
            : flowsOutcome.status === "rejected"
              ? flowsOutcome.reason
              : networkOutcome.status === "rejected"
                ? networkOutcome.reason
                : null;
        setAnalyticsError(
          firstReason?.message ||
            "Analytics endpoints unavailable — ensure the API server has been restarted.",
        );
      } else {
        setAnalyticsError("");
      }

      setIsAnalyticsLoading(false);
    });

    return () => {
      isCancelled = true;
    };
  }, [
    analyticsIncludeContracts,
    analyticsRefreshNonce,
    analyticsWindowDays,
    isAnalyticsOpen,
    selectedTokenSymbol,
  ]);

  const handleOpenAnalyticsTab = useCallback((tabKey = "health") => {
    if (tabKey === "health" || tabKey === "flows" || tabKey === "network") {
      setAnalyticsActiveTab(tabKey);
    }
    setIsAnalyticsOpen(true);
    triggerMotionCue("modal");
  }, [triggerMotionCue]);

  function handleAnalyticsLocateAddress(address) {
    const cleanAddress = String(address || "").trim();
    if (!cleanAddress) return;
    setIsAnalyticsOpen(false);
    const existingNode = nodeById.get(cleanAddress);
    if (existingNode) {
      handleSelectAndFocusNode(existingNode);
      return;
    }
    handleShowNodeConnections(cleanAddress);
  }

  function handleSwitchTokenAndLocateAddress(targetTokenSymbol, address) {
    const cleanToken = String(targetTokenSymbol || "").trim().toUpperCase();
    const cleanAddress = String(address || "").trim();
    if (!cleanToken) return;
    setIsAnalyticsOpen(false);
    if (!cleanAddress) {
      setSelectedTokenSymbol(cleanToken);
      return;
    }
    if (cleanToken === String(selectedTokenSymbol || "").trim().toUpperCase()) {
      handleAnalyticsLocateAddress(cleanAddress);
      return;
    }
    setIsTraceToolOpen(false);
    setSelectedTraceDbPathKey("");
    setTraceFromNodeId("");
    setTraceToNodeId("");
    setTraceFromQuery("");
    setTraceToQuery("");
    setTraceDbPaths([]);
    setTraceStatusMessage("");
    setSearchQuery("");
    setActiveHolderTypeFilter("");
    setHoveredNode(null);
    setSelectedNode(null);
    closeTransfersModal();
    setSelectedTokenSymbol(cleanToken);
    setSearchedRootAddress(cleanAddress);
    setIsConnectionsView(true);
    markInvestigationDone("exploreNetwork");
    triggerMotionCue("connections");
  }

  function handleAnalyticsOpenAddressTx(address, label = "") {
    const cleanAddress = String(address || "").trim();
    if (!cleanAddress) return;
    setIsAnalyticsOpen(false);
    const existingNode = nodeById.get(cleanAddress);
    setSelectedNode(
      existingNode || {
        id: cleanAddress,
        label: String(label || "").trim() || cleanAddress,
        value: 0,
        pct: 0,
        type: "minor",
      },
    );
    setIsTransfersModalOpen(true);
    triggerMotionCue("modal");
  }

  const handleToggleWatchlist = useCallback(
    (node) => {
      const added = toggleWatchlist(node, selectedTokenSymbol);
      markInvestigationDone("personalizeOrCompare");
      showToast(
        added ? "Added wallet to Watchlist" : "Removed wallet from Watchlist",
      );
    },
    [markInvestigationDone, selectedTokenSymbol, showToast, toggleWatchlist],
  );

  const handleSaveWalletAlias = useCallback(
    (address, alias) => {
      setWalletAlias(address, alias);
      const trimmed = String(alias || "").trim();
      if (trimmed) {
        markInvestigationDone("personalizeOrCompare");
        showToast(`Saved nickname "${trimmed}"`);
      } else {
        showToast("Cleared wallet nickname");
      }
    },
    [markInvestigationDone, setWalletAlias, showToast],
  );

  const handleTraceFromWallet = useCallback(
    (node) => {
      const address = String(node?.id || "").trim();
      if (!address) return;
      setSearchedRootAddress("");
      setIsConnectionsView(false);
      setConnectionsGraphContext(null);
      setConnectionMinAmount("");
      setSelectedTraceDbPathKey("");
      setTraceFromNodeId(address);
      setTraceFromQuery(address);
      setIsTraceToolOpen(true);
      markInvestigationDone("exploreNetwork");
    },
    [markInvestigationDone],
  );

  async function handleCopyTransactionHash(hash) {
    const copied = await copyTextToClipboard(hash);
    if (!copied) return;
    setCopiedTxHash(hash);
    window.setTimeout(() => setCopiedTxHash(null), 1400);
  }

  useEffect(() => {
    function onKeyDown(event) {
      const targetTag = String(event.target?.tagName || "").toLowerCase();
      const isTypingTarget =
        targetTag === "input" ||
        targetTag === "textarea" ||
        targetTag === "select" ||
        event.target?.isContentEditable;

      if (event.key === "/" && !isTypingTarget) {
        event.preventDefault();
        document.getElementById("header-search-input")?.focus();
        return;
      }

      if (
        !isTypingTarget &&
        (event.ctrlKey || event.metaKey) &&
        String(event.key || "").toLowerCase() === "k"
      ) {
        event.preventDefault();
        setIsCommandPaletteOpen(true);
        return;
      }

      if (String(event.key || "").toLowerCase() === "g" && !isTypingTarget) {
        event.preventDefault();
        bubbleMapActionsRef.current?.fitToView?.();
        return;
      }

      if (String(event.key || "").toLowerCase() === "f" && !isTypingTarget) {
        event.preventDefault();
        setIsFocusMode((current) => !current);
        return;
      }

      if (event.key === "Escape") {
        if (clearActiveContext()) return;
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clearActiveContext]);

  const trustStatus = useMemo(() => {
    const apiHealthy =
      !isUsingMockApiFallback &&
      !String(mapDataStatus || "")
        .toLowerCase()
        .includes("failed") &&
      !String(mapDataStatus || "")
        .toLowerCase()
        .includes("unavailable");

    return {
      apiHealthy,
    };
  }, [isUsingMockApiFallback, mapDataStatus]);

  const hasMapError = useMemo(() => {
    const statusText = String(mapDataStatus || "").toLowerCase();
    return (
      statusText.includes("failed") ||
      statusText.includes("unavailable") ||
      statusText.includes("unable")
    );
  }, [mapDataStatus]);

  const mapRecoveryState = useMapRecoveryState({
    activeHolderTypeFilter,
    activeTokenInfo,
    connectionMinAmount,
    filteredNodes,
    handleClearConnections,
    handleRetryGraphLoad,
    hasMapError,
    isConnectionsView,
    isMapLoading,
    searchQuery,
    setActiveHolderTypeFilter,
    setSearchQuery,
  });

  const selectedTraceDbPath = useMemo(() => {
    if (!selectedTraceDbPathKey) {
      return null;
    }

    return (
      traceDbPaths.find((item) => {
        const nodePath = Array.isArray(item?.nodePath) ? item.nodePath : [];
        return nodePath.join("->") === selectedTraceDbPathKey;
      }) || null
    );
  }, [selectedTraceDbPathKey, traceDbPaths]);

  const tracePathKnownNodesById = useMemo(() => {
    const nodeMap = new Map();

    [
      ...displaySummaryNodes,
      ...displayNodes,
      ...legendScopedDisplayGraph.nodes,
    ].forEach((node) => {
      const nodeId = String(node?.id || "").trim();
      if (!nodeId || nodeMap.has(nodeId)) {
        return;
      }

      nodeMap.set(nodeId, node);
    });

    return nodeMap;
  }, [displayNodes, displaySummaryNodes, legendScopedDisplayGraph.nodes]);

  const selectedTraceDbPathGraph = useMemo(
    () =>
      buildTracePathGraph(
        selectedTraceDbPath ? [selectedTraceDbPath] : [],
        tracePathKnownNodesById,
      ),
    [selectedTraceDbPath, tracePathKnownNodesById],
  );

  const selectedTraceDbPathRender = useMemo(() => {
    if (!selectedTraceDbPathGraph) {
      return null;
    }

    const nodeIds = selectedTraceDbPathGraph.nodes.map((node) => node.id);
    const linkKeys = selectedTraceDbPathGraph.links.map((link) =>
      getLinkKey(link.source, link.target),
    );

    return {
      nodeIds,
      linkKeys,
      pathKey:
        selectedTraceDbPath?.nodePath?.join("->") || "selected-trace-db-path",
      status: "Showing the selected database path as a focused graph.",
    };
  }, [selectedTraceDbPath, selectedTraceDbPathGraph]);

  // The API already ranks paths (fewest hops, then largest bottleneck volume).
  const traceListedDbPaths = useMemo(() => {
    if (!Array.isArray(traceDbPaths) || !traceDbPaths.length) {
      return [];
    }

    return traceDbPaths
      .filter(
        (item) => Array.isArray(item?.nodePath) && item.nodePath.length >= 2,
      )
      .slice(0, Math.min(TRACE_PATH_HIGHLIGHT_LIMIT, TRACE_PATH_LIST_LIMIT));
  }, [traceDbPaths]);

  const traceRenderableDbPaths = useMemo(
    () => traceListedDbPaths.slice(0, TRACE_PATH_RENDER_LIMIT),
    [traceListedDbPaths],
  );

  const traceDbPathHighlights = useMemo(() => {
    if (!traceListedDbPaths.length) {
      return [];
    }

    return traceRenderableDbPaths.flatMap((item, index) => {
      const nodePath = Array.isArray(item?.nodePath)
        ? item.nodePath
            .map((nodeId) => String(nodeId || "").trim())
            .filter(Boolean)
        : [];

      if (nodePath.length < 2) {
        return [];
      }

      const linkKeys = [];
      for (let nodeIndex = 0; nodeIndex < nodePath.length - 1; nodeIndex += 1) {
        linkKeys.push(getLinkKey(nodePath[nodeIndex], nodePath[nodeIndex + 1]));
      }

      return {
        pathKey: nodePath.join("->"),
        color:
          TRACE_PATH_COLOR_PALETTE[index % TRACE_PATH_COLOR_PALETTE.length],
        nodeIds: nodePath,
        linkKeys,
      };
    });
  }, [traceListedDbPaths.length, traceRenderableDbPaths]);

  const traceRenderableDbPathsGraph = useMemo(
    () => buildTracePathGraph(traceRenderableDbPaths, tracePathKnownNodesById),
    [tracePathKnownNodesById, traceRenderableDbPaths],
  );

  const renderedGraphNodes =
    traceRenderableDbPathsGraph?.nodes || filteredNodes;
  const renderedGraphLinks =
    traceRenderableDbPathsGraph?.links || filteredLinks;
  const hasTraceDbPathsGraph = Boolean(traceRenderableDbPathsGraph);

  const lensOverlay = useMemo(
    () =>
      buildLensOverlay({
        lensMode: hasTraceDbPathsGraph ? "tier" : mapLensMode,
        nodes: renderedGraphNodes,
        links: renderedGraphLinks,
        topMovers: currentTokenTopMovers,
        topMoversHorizon,
        colorTheme,
      }),
    [
      colorTheme,
      currentTokenTopMovers,
      hasTraceDbPathsGraph,
      mapLensMode,
      renderedGraphLinks,
      renderedGraphNodes,
      topMoversHorizon,
    ],
  );

  useEffect(() => {
    if (!activeHolderTypeFilter || isMapLoading || !renderedGraphNodes.length) {
      return;
    }
    const bucket = lensOverlay?.bucketByKey?.get(activeHolderTypeFilter);
    if (!bucket || bucket.count === 0) {
      setActiveHolderTypeFilter("");
    }
  }, [activeHolderTypeFilter, isMapLoading, lensOverlay, renderedGraphNodes.length]);

  const selectedNodeFlowCount = useMemo(() => {
    const targetId = String(resolvedSelectedNode?.id || "").trim();
    if (!targetId || !Array.isArray(renderedGraphLinks)) return 0;
    let count = 0;
    renderedGraphLinks.forEach((link) => {
      const sourceId =
        typeof link?.source === "object" ? link.source?.id : link?.source;
      const destId =
        typeof link?.target === "object" ? link.target?.id : link?.target;
      if (sourceId === targetId || destId === targetId) {
        count += 1;
      }
    });
    return count;
  }, [renderedGraphLinks, resolvedSelectedNode?.id]);

  useEffect(() => {
    if (!selectedNode) return;
    const stillExists = renderedGraphNodes.some(
      (node) => node.id === selectedNode.id,
    );
    if (!stillExists) {
      setSelectedNode(null);
    }
  }, [renderedGraphNodes, selectedNode]);

  const primaryTraceDbPathNodePath = useMemo(() => {
    if (
      Array.isArray(selectedTraceDbPath?.nodePath) &&
      selectedTraceDbPath.nodePath.length
    ) {
      return selectedTraceDbPath.nodePath;
    }

    const firstRankedTracePath = traceListedDbPaths[0];
    return Array.isArray(firstRankedTracePath?.nodePath)
      ? firstRankedTracePath.nodePath
      : [];
  }, [selectedTraceDbPath, traceListedDbPaths]);

  const executiveSummary = useExecutiveSummary({
    currentSupplyBase,
    hasTraceDbPathsGraph,
    renderedGraphLinks,
    renderedGraphNodes,
  });

  const handleShareSnapshot = useCallback(
    async (node) => {
      const shareUrl =
        typeof window !== "undefined" ? window.location.href : "";
      const copied = shareUrl ? await copyTextToClipboard(shareUrl) : false;
      const canvas = bubbleMapActionsRef.current?.getCanvas?.() || null;
      const targetNode = node || resolvedSelectedNode;
      const { exportSnapshotCardPng } = await import("./lib/shareCard");
      const exportedPng = await exportSnapshotCardPng({
        canvas,
        tokenSymbol: selectedTokenSymbol,
        title: targetNode
          ? `${targetNode.label || targetNode.shortAddr} (${selectedTokenSymbol})`
          : `${selectedTokenSymbol} Distribution Snapshot`,
        subtitle: targetNode
          ? targetNode.id
          : `${renderedGraphNodes.length.toLocaleString()} wallets · ${renderedGraphLinks.length.toLocaleString()} links`,
        metrics: targetNode
          ? [
              {
                label: "Supply Share",
                value: fmtSharePct(
                  targetNode.value,
                  currentSupplyBase,
                  targetNode.pct,
                ),
              },
              {
                label: "Holdings",
                value: `${fmtTokenAmount(targetNode.value)} ${activeTokenInfo.name}`,
              },
              {
                label: "USD Value",
                value: fmtUsdAmount(
                  targetNode.value * Number(activeTokenInfo.price),
                ),
              },
              {
                label: "Holder Tier",
                value:
                  HOLDER_TYPES[targetNode.type]?.label ||
                  targetNode.type ||
                  "Holder",
              },
            ]
          : [
              {
                label: "Visible Wallets",
                value: Number(
                  executiveSummary?.visibleWallets || 0,
                ).toLocaleString(),
              },
              {
                label: "Top 10 Concentration",
                value: `${Number(executiveSummary?.concentrationTop10 || 0).toFixed(1)}%`,
              },
              {
                label: "Top Wallet Share",
                value: `${Number(executiveSummary?.topWalletShare || 0).toFixed(2)}%`,
              },
              {
                label: "Token Price",
                value: Number.isFinite(Number(activeTokenInfo.price))
                  ? fmtUsdAmount(Number(activeTokenInfo.price))
                  : "N/A",
              },
            ],
        theme: colorTheme,
      });

      if (exportedPng && copied) {
        showToast("Snapshot card downloaded & link copied");
      } else if (copied) {
        showToast("Shareable link copied to clipboard");
      } else if (exportedPng) {
        showToast("Snapshot card downloaded");
      }
    },
    [
      activeTokenInfo.name,
      activeTokenInfo.price,
      colorTheme,
      currentSupplyBase,
      executiveSummary?.concentrationTop10,
      executiveSummary?.topWalletShare,
      executiveSummary?.visibleWallets,
      renderedGraphLinks.length,
      renderedGraphNodes.length,
      resolvedSelectedNode,
      selectedTokenSymbol,
      showToast,
    ],
  );

  useEffect(() => {
    recordVisitSnapshot(selectedTokenSymbol, executiveSummary, isMapLoading);
  }, [executiveSummary, isMapLoading, recordVisitSnapshot, selectedTokenSymbol]);

  const lastVisitDelta = useMemo(
    () => getLastVisitDelta(selectedTokenSymbol, executiveSummary, isMapLoading),
    [executiveSummary, getLastVisitDelta, isMapLoading, selectedTokenSymbol],
  );

  const moverNodeIds = useMemo(
    () =>
      currentTokenTopMovers
        .map((mover) => String(mover?.address || "").trim())
        .filter(Boolean),
    [currentTokenTopMovers],
  );

  const watchlistedNodeIds = useMemo(
    () => Array.from(watchlistedAddressSet),
    [watchlistedAddressSet],
  );

  const topHolderNode = useMemo(() => {
    if (!filteredNodes.length) return null;
    return filteredNodes.reduce((best, candidate) =>
      Number(candidate?.value || 0) > Number(best?.value || 0)
        ? candidate
        : best,
    );
  }, [filteredNodes]);

  const activeTracePathHighlights = useMemo(() => {
    if (traceDbPathHighlights.length) {
      if (selectedTraceDbPathKey) {
        const selectedHighlight = traceDbPathHighlights.find(
          (path) => path.pathKey === selectedTraceDbPathKey,
        );
        if (selectedHighlight) {
          return [selectedHighlight];
        }
      }
      return traceDbPathHighlights;
    }

    if (selectedTraceDbPathRender?.nodeIds?.length > 0) {
      return [
        {
          pathKey:
            selectedTraceDbPathRender.pathKey || "selected-trace-db-path",
          color: TRACE_PATH_COLOR_PALETTE[0],
          nodeIds: selectedTraceDbPathRender.nodeIds,
          linkKeys: selectedTraceDbPathRender.linkKeys,
        },
      ];
    }

    return [];
  }, [
    selectedTraceDbPathRender,
    selectedTraceDbPathKey,
    traceDbPathHighlights,
  ]);

  const activeTraceNodeIds = useMemo(
    () =>
      Array.from(
        new Set(
          activeTracePathHighlights.flatMap((path) =>
            Array.isArray(path?.nodeIds) ? path.nodeIds : [],
          ),
        ),
      ),
    [activeTracePathHighlights],
  );

  const activeTraceLinkKeys = useMemo(
    () =>
      Array.from(
        new Set(
          activeTracePathHighlights.flatMap((path) =>
            Array.isArray(path?.linkKeys) ? path.linkKeys : [],
          ),
        ),
      ),
    [activeTracePathHighlights],
  );

  const activeTraceStatus =
    traceDbPathHighlights.length > 0
      ? `${traceStatusMessage ? `${traceStatusMessage} ` : ""}${
          selectedTraceDbPathRender?.nodeIds?.length
            ? "The selected path is highlighted on the map."
            : `The top ${activeTracePathHighlights.length.toLocaleString()} are drawn on the map.`
        }`
      : selectedTraceDbPathRender?.status ||
        traceStatusMessage ||
        "Search current map wallets or paste full wallet addresses to trace across database paths.";

  const diagnosticsDetails = useMemo(() => {
    const syncLag =
      Number.isFinite(blockSyncTargetHeight) && Number.isFinite(blockSyncHeight)
        ? Math.max(0, Number(blockSyncTargetHeight) - Number(blockSyncHeight))
        : null;
    return {
      apiHealth: trustStatus.apiHealthy ? "Online" : "Degraded",
      source: isUsingMockApiFallback ? "Mock fallback" : "Live API",
      syncLag,
      mapStatus: mapDataStatus || "Ready",
      lastApiErrorSource: lastApiError?.source || "None",
      lastApiErrorCode: lastApiError?.code || "None",
      lastApiErrorStatus: Number.isFinite(Number(lastApiError?.status))
        ? String(lastApiError.status)
        : "None",
      lastApiErrorRequestId: lastApiError?.requestId || "None",
      lastApiErrorMessage: lastApiError?.message || "None",
      lastApiErrorAt: Number.isFinite(Number(lastApiError?.recordedAt))
        ? new Date(lastApiError.recordedAt).toISOString()
        : "None",
      indexerUpdated: Number.isFinite(blockSyncUpdatedAt)
        ? new Date(blockSyncUpdatedAt).toISOString()
        : "Waiting",
      marketUpdated: Number.isFinite(priceLastUpdatedAt)
        ? new Date(priceLastUpdatedAt).toISOString()
        : "Waiting",
    };
  }, [
    blockSyncHeight,
    blockSyncTargetHeight,
    blockSyncUpdatedAt,
    isUsingMockApiFallback,
    lastApiError,
    mapDataStatus,
    priceLastUpdatedAt,
    trustStatus.apiHealthy,
  ]);

  useTraceDbPaths({
    isTraceToolOpen,
    selectedTokenSymbol,
    setIsTraceDbPathsLoading,
    setSelectedTraceDbPathKey,
    setTraceDbPaths,
    setTraceStatusMessage,
    traceFromAddress,
    traceSearchNonce,
    traceToAddress,
  });

  useEffect(() => {
    let isMounted = true;

    async function refreshCurrentTokenSnapshot() {
      const currentKey = String(selectedTokenSymbol || "").trim();
      if (!currentKey) {
        setCurrentSnapshotStatus("");
        return;
      }

      setCurrentSnapshotStatus(`Loading ${currentKey} snapshot...`);

      const result = await fetchTokenSnapshot(
        MAPS_API_BASE_URL,
        MAPS_API_REQUEST_TIMEOUT_MS,
        currentKey,
      );

      if (!isMounted) return;

      if (result.snapshot) {
        setTokenSnapshots((current) => ({
          ...current,
          [currentKey]:
            normalizeTokenSnapshot(result.snapshot) || result.snapshot,
        }));
        setTokenSnapshotHistory((current) =>
          mergeSnapshotIntoHistory(current, currentKey, result.snapshot),
        );
        setCurrentSnapshotStatus(
          result.fallbackUsed ? "Using fallback snapshot data." : "",
        );
        return;
      }

      setCurrentSnapshotStatus(`Unable to load ${currentKey} snapshot.`);
    }

    refreshCurrentTokenSnapshot().catch(() => {
      if (!isMounted) return;
      const currentKey = String(selectedTokenSymbol || "").trim();
      if (!currentKey) return;
      setCurrentSnapshotStatus(`Unable to load ${currentKey} snapshot.`);
    });

    return () => {
      isMounted = false;
    };
  }, [selectedTokenSymbol]);

  const currentTokenSnapshot = useMemo(() => {
    const currentKey = String(selectedTokenSymbol || "").trim();
    if (!currentKey) return null;
    return tokenSnapshots[currentKey] || null;
  }, [selectedTokenSymbol, tokenSnapshots]);

  const compareSnapshot = useMemo(() => {
    const compareKey = String(compareTokenSymbol || "").trim();
    if (!compareKey) return null;
    return tokenSnapshots[compareKey] || null;
  }, [compareTokenSymbol, tokenSnapshots]);

  useCompareSnapshot({
    compareTokenSymbol,
    setCompareSnapshotStatus,
    setLastApiError,
    setTokenSnapshotHistory,
    setTokenSnapshots,
  });

  const saveCurrentView = useCallback(() => {
    const label = String(savedViewName || "").trim();
    if (!label) return;
    const entry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      name: label,
      token: selectedTokenSymbol,
      searchQuery,
      rootAddress: searchedRootAddress,
      isConnectionsView,
      lensMode: mapLensMode,
      legendFilter: activeHolderTypeFilter,
      densityMode,
      physicsMode,
      labelDensityMode,
      createdAt: Date.now(),
    };
    setSavedViews((current) => [entry, ...current].slice(0, 16));
    setSavedViewName("");
    setIsSavedViewsOpen(true);
  }, [
    activeHolderTypeFilter,
    densityMode,
    isConnectionsView,
    labelDensityMode,
    mapLensMode,
    physicsMode,
    savedViewName,
    searchQuery,
    searchedRootAddress,
    selectedTokenSymbol,
  ]);

  const applySavedView = useCallback(
    (view) => {
      if (!view) return;
      setSelectedTokenSymbol(String(view.token || selectedTokenSymbol));
      setSearchQuery(String(view.searchQuery || ""));
      setSearchedRootAddress(String(view.rootAddress || ""));
      setIsConnectionsView(Boolean(view.isConnectionsView));
      setMapLensMode(normalizeMapLensMode(view.lensMode));
      setActiveHolderTypeFilter(String(view.legendFilter || ""));
      setDensityMode(
        String(view.densityMode || "comfortable") === "compact"
          ? "compact"
          : "comfortable",
      );
      setPhysicsMode(
        String(view.physicsMode || "balanced") === "fast"
          ? "fast"
          : String(view.physicsMode || "balanced") === "detailed"
            ? "detailed"
            : "balanced",
      );
      setLabelDensityMode(
        String(view.labelDensityMode || "balanced") === "minimal"
          ? "minimal"
          : String(view.labelDensityMode || "balanced") === "detailed"
            ? "detailed"
            : "balanced",
      );
      setIsSavedViewsOpen(false);
    },
    [selectedTokenSymbol],
  );

  const removeSavedView = useCallback((viewId) => {
    setSavedViews((current) => current.filter((view) => view.id !== viewId));
  }, []);

  useEffect(() => {
    if (isCompareModeOpen) {
      markInvestigationDone("personalizeOrCompare");
    }
  }, [isCompareModeOpen, markInvestigationDone]);

  useEffect(() => {
    if (isTraceToolOpen) {
      markInvestigationDone("exploreNetwork");
    }
  }, [isTraceToolOpen, markInvestigationDone]);

  const exportSnapshotCardPreset = useCallback(async () => {
    await handleShareSnapshot(null);
    setIsExportPresetsOpen(false);
  }, [handleShareSnapshot]);

  const exportVisibleGraphPreset = useCallback(() => {
    const graphPayload = {
      token: selectedTokenSymbol,
      nodes: filteredNodes,
      links: filteredLinks,
      exportedAt: new Date().toISOString(),
    };
    downloadBlobFile(
      JSON.stringify(graphPayload, null, 2),
      "application/json;charset=utf-8",
      `phantasma-visible-graph-${selectedTokenSymbol.toLowerCase()}.json`,
    );
    setIsExportPresetsOpen(false);
  }, [filteredLinks, filteredNodes, selectedTokenSymbol]);

  function exportTopHoldersPreset() {
    const headers = ["Rank", "Address", "Label", "Amount", "Share (%)", "Type"];
    const rows = filteredNodes.slice(0, 50).map((node, index) => {
      const share =
        currentSupplyBase > 0
          ? ((Number(node?.value || 0) / currentSupplyBase) * 100).toFixed(4)
          : Number(node?.pct || 0).toFixed(4);
      return [
        index + 1,
        node.id,
        node.label,
        Number(node.value || 0),
        share,
        node.type,
      ];
    });
    downloadBlobFile(
      rowsToCsv(headers, rows),
      "text/csv;charset=utf-8",
      `phantasma-top-holders-${selectedTokenSymbol.toLowerCase()}.csv`,
    );
    setIsExportPresetsOpen(false);
  }

  async function exportFilteredTransactionsPreset() {
    try {
      const rows = await buildExportRows();
      downloadBlobFile(
        transactionExportRowsToCsv(rows),
        "text/csv;charset=utf-8",
        `phantasma-filtered-transactions-${selectedTokenSymbol.toLowerCase()}.csv`,
      );
    } catch (error) {
      setLastApiError(
        buildApiErrorRecord(error, "transactions", "Transaction export failed"),
      );
    } finally {
      setIsExportPresetsOpen(false);
    }
  }

  usePopoutDismissal({
    compareButtonRef,
    comparePopoutRef,
    diagnosticsButtonRef,
    diagnosticsPopoutRef,
    exportPresetsButtonRef,
    exportPresetsPopoutRef,
    isCompareModeOpen,
    isDiagnosticsOpen,
    isExportPresetsOpen,
    isSavedViewsOpen,
    savedViewsButtonRef,
    savedViewsPopoutRef,
    setIsCompareModeOpen,
    setIsDiagnosticsOpen,
    setIsExportPresetsOpen,
    setIsSavedViewsOpen,
  });

  useEffect(() => {
    if (!isTraceToolOpen) return undefined;

    function handlePointerDown(event) {
      const target = event.target;
      const isInsideTracePanel = traceToolPanelRef.current?.contains(target);
      const isInsideTraceLegend = traceLegendPanelRef.current?.contains(target);
      const isOnTraceToggle = traceToggleButtonRef.current?.contains(target);
      if (isInsideTracePanel || isInsideTraceLegend || isOnTraceToggle) return;
      setIsTraceToolOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [isTraceToolOpen]);

  const commandPaletteActions = useCommandPaletteActions({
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
    supportedLocales,
    t,
  });

  const filteredCommandPaletteActions = useMemo(() => {
    const query = String(commandPaletteQuery || "")
      .trim()
      .toLowerCase();
    if (!query) return commandPaletteActions;
    return commandPaletteActions.filter((action) =>
      action.label.toLowerCase().includes(query),
    );
  }, [commandPaletteActions, commandPaletteQuery]);

  useEffect(() => {
    if (!isExportMenuOpen) return undefined;

    function onMouseDown(event) {
      if (exportMenuRef.current?.contains(event.target)) return;
      setIsExportMenuOpen(false);
    }

    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [isExportMenuOpen]);

  useEffect(() => {
    if (!activeTransactionFilter) return undefined;

    function handlePointerDown(event) {
      const activeRefByFilter = {
        dir: dirFilterRef,
        counterparty: counterpartyFilterRef,
        time: timeFilterRef,
        amount: amountFilterRef,
        usd: usdFilterRef,
      };
      const activeRef = activeRefByFilter[activeTransactionFilter];

      if (activeRef.current?.contains(event.target)) return;
      setActiveTransactionFilter(null);
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [activeTransactionFilter, setActiveTransactionFilter]);

  const clampedMapLoadingProgress = Math.max(
    0,
    Math.min(100, Math.round(mapLoadingProgress)),
  );
  const mapLoadingPhaseLabel =
    mapLoadingDisplayedPhase === "balances"
      ? t("loading.phaseBalances")
      : mapLoadingDisplayedPhase === "addresses"
        ? t("loading.phaseTransfers")
        : mapLoadingDisplayedPhase === "topology"
          ? t("loading.phaseNetwork")
          : t("shell.ready");
  const mapLoadingStageDetail = isMapLoadingReadyState
    ? t("loading.subtitleReady")
    : mapLoadingDisplayedPhase === "balances"
      ? t("loading.fetchingBalances")
      : mapLoadingDisplayedPhase === "addresses"
        ? t("loading.resolvingWallets")
        : isMapLoadingSlow
          ? t("loading.processingLargePayload")
          : t("loading.preparingRender");
  const mapLoadingAriaStatus =
    mapLoadingDisplayedPhase === "ready"
      ? t("loading.subtitleReady")
      : t("loading.subtitlePhase", { phase: mapLoadingPhaseLabel });
  const hasMapLoadingEvidence =
    Number.isFinite(mapLoadingEvidence?.wallets) ||
    Number.isFinite(mapLoadingEvidence?.links);
  const mapLoadingNodeCount = Number.isFinite(mapLoadingEvidence?.wallets)
    ? Math.max(0, Math.round(mapLoadingEvidence.wallets))
    : 0;
  const mapLoadingEdgeCount = Number.isFinite(mapLoadingEvidence?.links)
    ? Math.max(0, Math.round(mapLoadingEvidence.links))
    : 0;
  const mapLoadingEvidenceDetail = hasMapLoadingEvidence
    ? t("loading.evidenceCounts", {
        wallets: mapLoadingNodeCount.toLocaleString(),
        links: mapLoadingEdgeCount.toLocaleString(),
      })
    : t("loading.evidenceScanning");
  const activeViewLabel = isConnectionsView
    ? activeGraphRootAddress
      ? t("shell.viewConnectionsAround", {
          addr: shortenAddress(activeGraphRootAddress),
        })
      : t("shell.viewConnections")
    : searchedRootAddress
      ? t("shell.viewFocusedOn", {
          addr: shortenAddress(searchedRootAddress),
        })
      : t("shell.viewTokenOverview");
  const activeLegendLabel = activeHolderTypeFilter
    ? resolveLensBucketLabel(
        hasTraceDbPathsGraph ? "tier" : mapLensMode,
        activeHolderTypeFilter,
        lensOverlay?.bucketByKey?.get(activeHolderTypeFilter)?.label ||
          HOLDER_TYPES[activeHolderTypeFilter]?.label ||
          activeHolderTypeFilter,
        t,
      )
    : t("shell.allWallets");
  const shellStatusLabel = isMapLoading
    ? t("shell.loadingGraph", { symbol: selectedTokenSymbol })
    : mapDataStatus || t("shell.ready");
  const commandPaletteButtonLabel = isMobileViewport
    ? t("shell.actions")
    : t("shell.command");
  const commandPaletteHeadingLabel = isMobileViewport
    ? t("command.titleMobile")
    : t("command.titleDesktop");
  const localizedTokenSelectorStatus = useMemo(() => {
    const raw = String(tokenSelectorStatus || "").trim();
    if (!raw) return "";
    if (raw === "No API tokens available") {
      return t("stats.noApiTokensAvailable");
    }
    const showingMatch = raw.match(/^Showing (\d+) tracked tokens$/i);
    if (showingMatch) {
      return t("stats.showingTrackedTokens", { count: showingMatch[1] });
    }
    return raw;
  }, [t, tokenSelectorStatus]);
  const canvasLabels = useMemo(
    () => ({
      core: t("canvas.core"),
      entities: t("canvas.entities"),
      whales: t("canvas.whales"),
      holders: t("canvas.holders"),
    }),
    [t],
  );
  const footerMapStatus = useMemo(() => {
    const statusText = String(mapDataStatus || "").trim();
    if (!statusText) return "";

    if (statusText.toLowerCase().startsWith("live graph loaded from ")) {
      return "";
    }

    return statusText;
  }, [mapDataStatus]);
  const isAddressGraphFallbackVisible = /^Address graph unavailable/i.test(
    String(footerMapStatus || "").trim(),
  );

  const effectiveStatsCollapsed = isFocusMode
    ? true
    : isMobileViewport
      ? !isMobileStatsOpen
      : isStatsCollapsed;
  const onboardingTutorialStepCount = ONBOARDING_TUTORIAL_STEPS.length;
  const onboardingTutorialStepIndex = Math.min(
    Math.max(onboardingTutorialStep, 0),
    Math.max(onboardingTutorialStepCount - 1, 0),
  );
  const baseOnboardingStep =
    ONBOARDING_TUTORIAL_STEPS[onboardingTutorialStepIndex] ||
    ONBOARDING_TUTORIAL_STEPS[0];
  const onboardingStepNumber = onboardingTutorialStepIndex + 1;
  const currentOnboardingStep = {
    ...baseOnboardingStep,
    title: t(`onboarding.step${onboardingStepNumber}Title`),
    detail: t(`onboarding.step${onboardingStepNumber}Detail`),
    tip: t(`onboarding.step${onboardingStepNumber}Tip`),
  };
  const isOnboardingFirstStep = onboardingTutorialStepIndex <= 0;
  const isOnboardingLastStep =
    onboardingTutorialStepIndex >= onboardingTutorialStepCount - 1;
  const activeTutorialTarget =
    isOnboardingVisible && isOnboardingAt === "tutorial"
      ? String(currentOnboardingStep?.target || "").trim()
      : "";

  function handleReplayTutorial() {
    setUserSkillLevel("beginner");
    setIsOnboardingAt("tutorial");
    setOnboardingTutorialStep(0);
    setIsOnboardingVisible(true);
  }

  return (
    <div
      className={`app-root theme-${colorTheme} density-${densityMode} ${isFocusMode ? "is-focus-mode" : ""} ${activeMotionCue ? `motion-${activeMotionCue}` : ""}`}
    >
      {!isFocusMode && !isSaturnBannerDismissed ? (
        <SaturnTradeBanner
          trades={saturnTrades}
          txExplorerBase={PHANTASMA_TX_EXPLORER_BASE}
          onDismiss={() => setIsSaturnBannerDismissed(true)}
        />
      ) : null}
      <Header
        onSearch={handleHeaderSearch}
        onSelectSearchNode={handleSelectAndFocusNode}
        searchSuggestions={displaySummaryNodes}
        recentSearches={recentSearches}
        topHolderSuggestion={topHolderNode}
        onLogoClick={handleGoToInitialSoulGraph}
        searchInputValue={isConnectionsView ? searchedRootAddress : searchQuery}
        tokenInfo={activeTokenInfo}
        blockSyncHeight={blockSyncHeight}
        blockSyncTargetHeight={blockSyncTargetHeight}
        colorTheme={colorTheme}
        onThemeChange={setColorTheme}
        graphEdgeLimit={graphEdgeLimit}
        graphNodeLimit={graphNodeLimit}
        defaultGraphEdgeLimit={MAPS_API_GRAPH_EDGE_LIMIT}
        defaultGraphNodeLimit={MAPS_API_GRAPH_NODE_LIMIT}
        onGraphSettingsApply={handleGraphSettingsApply}
        isGraphMaxModeEnabled={isTokenGraphMaxModeActive}
        canUseGraphMaxMode={true}
        isConnectionsView={isConnectionsView}
        availableNodeCount={
          isConnectionsView
            ? maxModeScopeGraph.nodes.length
            : activeHolderTypeFilter
              ? maxModeScopeGraph.nodes.length
              : Number.isFinite(activeTokenInfo?.globalHolderCount)
                ? activeTokenInfo.globalHolderCount
                : overallMaxGraphStats.wallets
        }
        availableEdgeCount={
          isConnectionsView
            ? maxModeScopeGraph.links.length
            : activeHolderTypeFilter
              ? maxModeScopeGraph.links.length
              : overallMaxGraphStats.connections
        }
        renderedNodeCount={renderedGraphNodes.length}
        renderedEdgeCount={renderedGraphLinks.length}
        densityMode={densityMode}
        onDensityModeChange={setDensityMode}
        trustStatus={trustStatus}
        isFocusMode={isFocusMode}
        onFocusModeChange={setIsFocusMode}
        physicsMode={physicsMode}
        onPhysicsModeChange={setPhysicsMode}
        labelDensityMode={labelDensityMode}
        onLabelDensityModeChange={setLabelDensityMode}
        onReplayTutorial={handleReplayTutorial}
        tutorialHighlightTarget={activeTutorialTarget}
        isMobileViewport={isMobileViewport}
      />
      <AppShellBar
        activeLegendLabel={activeLegendLabel}
        activeTokenIconUrl={activeTokenInfo.iconUrl}
        activeTutorialTarget={activeTutorialTarget}
        activeViewLabel={activeViewLabel}
        availableTokenSymbols={availableTokenSymbols}
        tokenIconSet={tokenIconSet}
        canEnhanceTopLevelGraph={canEnhanceTopLevelGraph}
        commandButtonRef={commandButtonRef}
        commandPaletteButtonLabel={commandPaletteButtonLabel}
        compareButtonRef={compareButtonRef}
        analyticsButtonRef={analyticsButtonRef}
        isAnalyticsOpen={isAnalyticsOpen}
        onOpenAnalytics={() => handleOpenAnalyticsTab(analyticsActiveTab)}
        onPrefetchAnalytics={loadAnalyticsModal}
        onPrefetchTrace={loadTraceToolForm}
        diagnosticsButtonRef={diagnosticsButtonRef}
        exportPresetsButtonRef={exportPresetsButtonRef}
        isDiagnosticsOpen={isDiagnosticsOpen}
        isExportPresetsOpen={isExportPresetsOpen}
        isGraphEnrichmentEnabled={isGraphEnrichmentEnabled}
        isGraphEnrichmentLoading={isGraphEnrichmentLoading}
        isMobileViewport={isMobileViewport}
        isTraceToolOpen={isTraceToolOpen}
        onOpenTokenPicker={() => setIsTokenPickerOpen(true)}
        onSelectTokenSymbol={(token) => setSelectedTokenSymbol(token)}
        renderedGraphLinks={renderedGraphLinks}
        renderedGraphNodes={renderedGraphNodes}
        savedViewsButtonRef={savedViewsButtonRef}
        selectedTokenSymbol={selectedTokenSymbol}
        setConnectionMinAmount={setConnectionMinAmount}
        setConnectionsGraphContext={setConnectionsGraphContext}
        setIsCommandPaletteOpen={setIsCommandPaletteOpen}
        setIsCompareModeOpen={setIsCompareModeOpen}
        setIsConnectionsView={setIsConnectionsView}
        setIsDiagnosticsOpen={setIsDiagnosticsOpen}
        setIsExportPresetsOpen={setIsExportPresetsOpen}
        setIsGraphEnrichmentEnabled={setIsGraphEnrichmentEnabled}
        setIsSavedViewsOpen={setIsSavedViewsOpen}
        setIsTraceToolOpen={setIsTraceToolOpen}
        setSearchedRootAddress={setSearchedRootAddress}
        shellStatusLabel={shellStatusLabel}
        traceToggleButtonRef={traceToggleButtonRef}
      />
      {isSavedViewsOpen ? (
        <SavedViewsPopout
          applySavedView={applySavedView}
          removeSavedView={removeSavedView}
          saveCurrentView={saveCurrentView}
          savedViewName={savedViewName}
          savedViews={savedViews}
          savedViewsPopoutRef={savedViewsPopoutRef}
          setIsSavedViewsOpen={setIsSavedViewsOpen}
          setSavedViewName={setSavedViewName}
        />
      ) : null}
      {isCompareModeOpen ? (
        <ComparePopout
          activeTokenInfo={activeTokenInfo}
          availableTokenSymbols={availableTokenSymbols}
          tokenIconSet={tokenIconSet}
          comparePopoutRef={comparePopoutRef}
          compareSnapshot={compareSnapshot}
          compareSnapshotStatus={compareSnapshotStatus}
          compareTokenSymbol={compareTokenSymbol}
          currentSnapshotStatus={currentSnapshotStatus}
          currentTokenSnapshot={currentTokenSnapshot}
          selectedTokenSymbol={selectedTokenSymbol}
          setCompareTokenSymbol={setCompareTokenSymbol}
          setIsCompareModeOpen={setIsCompareModeOpen}
          showFeatureTip={!featureTipsSeen.compare}
          onDismissFeatureTip={() => markFeatureTipSeen("compare")}
        />
      ) : null}
      {isDiagnosticsOpen ? (
        <DiagnosticsPopout
          diagnosticsDetails={diagnosticsDetails}
          diagnosticsPopoutRef={diagnosticsPopoutRef}
          setIsDiagnosticsOpen={setIsDiagnosticsOpen}
        />
      ) : null}
      {isExportPresetsOpen ? (
        <ExportPresetsPopout
          exportFilteredTransactionsPreset={exportFilteredTransactionsPreset}
          exportPresetsPopoutRef={exportPresetsPopoutRef}
          exportSnapshotCardPreset={exportSnapshotCardPreset}
          exportTopHoldersPreset={exportTopHoldersPreset}
          exportVisibleGraphPreset={exportVisibleGraphPreset}
          setIsExportPresetsOpen={setIsExportPresetsOpen}
        />
      ) : null}
      {isCommandPaletteOpen ? (
        <CommandPalette
          commandPaletteHeadingLabel={commandPaletteHeadingLabel}
          commandPaletteQuery={commandPaletteQuery}
          filteredCommandPaletteActions={filteredCommandPaletteActions}
          isMobileViewport={isMobileViewport}
          setCommandPaletteQuery={setCommandPaletteQuery}
          setIsCommandPaletteOpen={setIsCommandPaletteOpen}
        />
      ) : null}
      {isOnboardingVisible && isOnboardingAt === "skill-selection" ? (
        <WelcomeDialog
          handleReplayTutorial={handleReplayTutorial}
          setIsOnboardingVisible={setIsOnboardingVisible}
          setUserSkillLevel={setUserSkillLevel}
        />
      ) : null}
      {isOnboardingVisible && isOnboardingAt === "tutorial" ? (
        <TourPanel
          currentOnboardingStep={currentOnboardingStep}
          isOnboardingFirstStep={isOnboardingFirstStep}
          isOnboardingLastStep={isOnboardingLastStep}
          onboardingTutorialStepCount={onboardingTutorialStepCount}
          onboardingTutorialStepIndex={onboardingTutorialStepIndex}
          setIsOnboardingVisible={setIsOnboardingVisible}
          setOnboardingTutorialStep={setOnboardingTutorialStep}
        />
      ) : null}
      <div className="main-layout">
        <div
          className={`map-area ${activeTutorialTarget === "map" ? "tutorial-highlight" : ""}`}
        >
          <BubbleMap
            nodes={renderedGraphNodes}
            links={renderedGraphLinks}
            onNodeClick={(node) => {
              setSelectedNode(node);
              if (isMobileViewport) {
                setIsMobileInspectOpen(false);
                if (node) {
                  setIsMobileStatsOpen(false);
                }
              }
              if (node?.id) {
                markInvestigationDone("inspectWhale");
              }
            }}
            onNodeDoubleClick={(node) => {
              if (node?.id) {
                handleShowNodeConnections(node.id);
              }
            }}
            onNodeHover={setHoveredNode}
            selectedNodeId={selectedNode?.id}
            currentSupply={currentSupplyBase}
            colorTheme={colorTheme}
            preserveUnconnectedNodes={
              hasTraceDbPathsGraph ||
              isTokenGraphMaxModeActive ||
              renderedGraphLinks.length === 0
            }
            physicsMode={physicsMode}
            layoutMode={hasTraceDbPathsGraph ? "path" : "organic"}
            labelDensityMode={labelDensityMode}
            traceNodeIds={activeTraceNodeIds}
            traceLinkKeys={activeTraceLinkKeys}
            tracePathHighlights={activeTracePathHighlights}
            moverNodeIds={moverNodeIds}
            watchlistedNodeIds={watchlistedNodeIds}
            mapLensMode={hasTraceDbPathsGraph ? "tier" : mapLensMode}
            lensOverlay={lensOverlay}
            activeLensFilter={hasTraceDbPathsGraph ? "" : activeHolderTypeFilter}
            isTraceOverlayActive={hasTraceDbPathsGraph}
            isCanvasPaused={isAnalyticsOpen || isTransfersModalOpen}
            isMobileViewport={isMobileViewport}
            tokenSymbol={selectedTokenSymbol}
            canvasLabels={canvasLabels}
            onReady={(actions) => {
              bubbleMapActionsRef.current = actions;
            }}
          />
          {!isMapLoading && !isFocusMode ? (
            <div
              className={`map-lens-bar ${isInsightBarDismissed ? "is-insight-hidden" : ""} ${hasTraceDbPathsGraph ? "is-disabled" : ""}`}
              role="group"
              aria-label={t("lens.mapColorLensAria")}
            >
              {MAP_LENS_MODES.map((lensKey) => {
                const lensDef = resolveLensMetaText(
                  lensKey,
                  MAP_LENS_META[lensKey],
                  t,
                );
                const isActive = mapLensMode === lensKey;
                return (
                  <button
                    key={lensKey}
                    type="button"
                    className={`map-lens-pill ${isActive ? "is-active" : ""}`}
                    aria-pressed={isActive}
                    disabled={hasTraceDbPathsGraph}
                    onClick={() => handleMapLensChange(lensKey)}
                    title={
                      hasTraceDbPathsGraph
                        ? t("stats.lensPausedTitle")
                        : `${lensDef.label}: ${lensDef.summary}`
                    }
                  >
                    {lensDef.shortLabel}
                  </button>
                );
              })}
            </div>
          ) : null}
          {!isInsightBarDismissed && !isMapLoading && !isFocusMode ? (
            <LiveInsightBar
              tokenSymbol={selectedTokenSymbol}
              executiveSummary={executiveSummary}
              topMovers={currentTokenTopMovers}
              topHolderNode={topHolderNode}
              lastVisitDelta={lastVisitDelta}
              onInspectAddress={(address) => {
                const match =
                  displaySummaryNodes.find((n) => n.id === address) ||
                  filteredNodes.find((n) => n.id === address);
                if (match) {
                  handleSelectAndFocusNode(match);
                } else {
                  handleShowNodeConnections(address);
                }
              }}
              onInspectNode={handleSelectAndFocusNode}
              onDismiss={() => setIsInsightBarDismissed(true)}
            />
          ) : null}
          <div className="map-global-filter-chips" aria-live="polite">
            {searchQuery ? (
              <button
                type="button"
                className="map-global-filter-chip"
                onClick={() => setSearchQuery("")}
              >
                {t("header.searchLabel")}: {searchQuery} ×
              </button>
            ) : null}
            {activeHolderTypeFilter ? (
              <button
                type="button"
                className="map-global-filter-chip"
                onClick={() => setActiveHolderTypeFilter("")}
              >
                {resolveLensMetaText(
                  hasTraceDbPathsGraph ? "tier" : mapLensMode,
                  lensOverlay?.meta,
                  t,
                ).shortLabel}
                : {activeLegendLabel} ×
              </button>
            ) : null}
            {isConnectionsView ? (
              <button
                type="button"
                className="map-global-filter-chip"
                onClick={handleClearConnections}
              >
                Connections mode ×
              </button>
            ) : null}
            {normalizeAmount(connectionMinAmount) > 0 ? (
              <button
                type="button"
                className="map-global-filter-chip"
                onClick={() => setConnectionMinAmount("")}
              >
                Connections min:{" "}
                {fmtTokenAmount(normalizeAmount(connectionMinAmount))}{" "}
                {activeTokenInfo.name} ×
              </button>
            ) : null}
            {activeTraceNodeIds.length ? (
              <button
                type="button"
                className="map-global-filter-chip"
                onClick={() => {
                  setSelectedTraceDbPathKey("");
                  setTraceFromNodeId("");
                  setTraceToNodeId("");
                  setTraceFromQuery("");
                  setTraceToQuery("");
                  setTraceDbPaths([]);
                  setTraceStatusMessage("");
                  setIsTraceToolOpen(false);
                }}
              >
                Trace active ×
              </button>
            ) : null}
          </div>
          {traceRenderableDbPaths.length ? (
            <Suspense fallback={null}>
              <TraceLegend
                handleShowAllTraceDbPaths={handleShowAllTraceDbPaths}
                handleShowTraceDbPath={handleShowTraceDbPath}
                handleTraceLegendPointerDown={handleTraceLegendPointerDown}
                isTraceLegendMinimized={isTraceLegendMinimized}
                isTracePaletteDocked={isTracePaletteDocked}
                selectedTraceDbPathKey={selectedTraceDbPathKey}
                setIsTraceLegendMinimized={setIsTraceLegendMinimized}
                traceDbPaths={traceDbPaths}
                traceLegendPanelRef={traceLegendPanelRef}
                traceLegendPosition={traceLegendPosition}
                traceRenderableDbPaths={traceRenderableDbPaths}
              />
            </Suspense>
          ) : null}
          <div className="map-trace-tool-wrap">
            {isTraceToolOpen ? (
              <Suspense fallback={null}>
                <TraceToolForm
                  activeTraceStatus={activeTraceStatus}
                  buildTraceOptionLabel={buildTraceOptionLabel}
                  effectiveStatsCollapsed={effectiveStatsCollapsed}
                  handleShowAllTraceDbPaths={handleShowAllTraceDbPaths}
                  handleShowTraceDbPath={handleShowTraceDbPath}
                  handleTraceToolSubmit={handleTraceToolSubmit}
                  isMobileViewport={isMobileViewport}
                  isTraceDbPathsLoading={isTraceDbPathsLoading}
                  isTracePaletteDocked={isTracePaletteDocked}
                  isTraceSearchReady={isTraceSearchReady}
                  primaryTraceDbPathNodePath={primaryTraceDbPathNodePath}
                  selectedTraceDbPathKey={selectedTraceDbPathKey}
                  setIsTraceToolOpen={setIsTraceToolOpen}
                  setSelectedTraceDbPathKey={setSelectedTraceDbPathKey}
                  setTraceFromNodeId={setTraceFromNodeId}
                  setTraceFromQuery={setTraceFromQuery}
                  setTraceToNodeId={setTraceToNodeId}
                  setTraceToQuery={setTraceToQuery}
                  traceDbPathHighlights={traceDbPathHighlights}
                  traceDbPaths={traceDbPaths}
                  traceFromNodeId={traceFromNodeId}
                  traceFromOptions={traceFromOptions}
                  traceFromQuery={traceFromQuery}
                  traceListedDbPaths={traceListedDbPaths}
                  traceToNodeId={traceToNodeId}
                  tokenSymbol={selectedTokenSymbol}
                  txExplorerBase={PHANTASMA_TX_EXPLORER_BASE}
                  traceToolPanelRef={traceToolPanelRef}
                  traceToOptions={traceToOptions}
                  traceToQuery={traceToQuery}
                  showFeatureTip={!featureTipsSeen.trace}
                  onDismissFeatureTip={() => markFeatureTipSeen("trace")}
                />
              </Suspense>
            ) : null}
          </div>
          {isMapLoaderVisible ? (
            <MapLoadingOverlay
              clampedMapLoadingProgress={clampedMapLoadingProgress}
              colorTheme={colorTheme}
              isMapLoaderExiting={isMapLoaderExiting}
              loadingThemeStyle={loadingThemeStyle}
              mapLoadingAriaStatus={mapLoadingAriaStatus}
              mapLoadingEvidenceDetail={mapLoadingEvidenceDetail}
              mapLoadingStageDetail={mapLoadingStageDetail}
              tokenSymbol={selectedTokenSymbol}
            />
          ) : null}
          {mapRecoveryState ? (
            <div className="map-empty-state" aria-live="polite">
              <div className="map-empty-state-title">
                {mapRecoveryState.title}
              </div>
              <div className="map-empty-state-copy">
                {mapRecoveryState.copy}
              </div>
              <div className="map-empty-state-actions">
                {mapRecoveryState.actions.map((action) => (
                  <button
                    key={action.key}
                    type="button"
                    className="map-empty-state-button"
                    onClick={action.onClick}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {resolvedSelectedNode && (!isMobileViewport || isMobileInspectOpen) ? (
            <div
              className="map-sheet-scrim"
              onClick={() => {
                if (isMobileViewport || isMobileInspectOpen) {
                  setIsMobileInspectOpen(false);
                } else {
                  setSelectedNode(null);
                  setHoveredNode(null);
                }
              }}
              aria-hidden="true"
            />
          ) : null}
          {resolvedSelectedNode && (!isMobileViewport || isMobileInspectOpen) ? (
            <div
              className={
                activeTutorialTarget === "selected-node"
                  ? "tutorial-highlight"
                  : ""
              }
            >
              <SelectedNodeCard
                node={resolvedSelectedNode}
                copiedAddress={copiedAddress}
                onCopyAddress={handleCopyAddress}
                explorerBase={PHANTASMA_EXPLORER_BASE}
                onClose={() => {
                  if (isMobileViewport || isMobileInspectOpen) {
                    setIsMobileInspectOpen(false);
                  } else {
                    setSelectedNode(null);
                  }
                }}
                fmtSharePct={fmtSharePct}
                currentSupply={currentSupplyBase}
                fmtTokenAmount={fmtTokenAmount}
                tokenName={activeTokenInfo.name}
                fmtUsdAmount={fmtUsdAmount}
                tokenPrice={Number(activeTokenInfo.price)}
                totalTransactionCount={totalTransactionCount}
                sparklineData={selectedNodeSparkline}
                canShowConnections={canShowSelectedNodeConnections}
                isConnectionsView={isConnectionsView}
                onShowConnections={handleShowNodeConnections}
                connectionMinAmount={connectionMinAmount}
                onConnectionMinAmountChange={setConnectionMinAmount}
                onRefreshConnections={handleResetConnectionMinimum}
                connectionMinPresets={connectionMinPresets}
                onOpenTransactions={() => {
                  setIsTransfersModalOpen(true);
                  triggerMotionCue("modal");
                }}
                isTransactionsLoading={isSelectedNodeTransactionsLoading}
                isActivityLoading={isSelectedNodeActivityLoading}
                isWatchlisted={isWatchlisted(resolvedSelectedNode.id)}
                onToggleWatchlist={handleToggleWatchlist}
                walletAlias={walletAliases[resolvedSelectedNode.id] || ""}
                onSaveWalletAlias={handleSaveWalletAlias}
                onTraceFromWallet={handleTraceFromWallet}
                onShareSnapshot={handleShareSnapshot}
                walletIntel={selectedNodeIntel}
                isWalletIntelLoading={isSelectedNodeIntelLoading}
                tokenIconSet={tokenIconSet}
                onSwitchTokenAndLocateAddress={handleSwitchTokenAndLocateAddress}
              />
            </div>
          ) : null}
          {isMobileViewport &&
          resolvedSelectedNode &&
          !isMobileInspectOpen &&
          !isMobileStatsOpen &&
          !isFocusMode ? (
            <div
              className="mobile-selected-dock"
              role="region"
              aria-label={t("selected.mobileDockAria")}
            >
              <div className="mobile-selected-dock-head">
                <span className="mobile-selected-dock-title" translate="no">
                  <strong>{resolvedSelectedNode.label}</strong>
                  <span className="mobile-selected-dock-share">
                    {selectedNodeFlowCount > 0
                      ? t("selected.mobileDockFlows", {
                          pct: fmtSharePct(
                            resolvedSelectedNode.value,
                            currentSupplyBase,
                            resolvedSelectedNode.pct,
                          ),
                          count: selectedNodeFlowCount,
                        })
                      : fmtSharePct(
                          resolvedSelectedNode.value,
                          currentSupplyBase,
                          resolvedSelectedNode.pct,
                        )}
                  </span>
                </span>
                <button
                  type="button"
                  className="mobile-selected-dock-close"
                  onClick={() => {
                    setSelectedNode(null);
                    setHoveredNode(null);
                    setIsMobileInspectOpen(false);
                  }}
                  aria-label={t("selected.mobileDockClearSelection")}
                  title={t("selected.mobileDockClearSelection")}
                >
                  ×
                </button>
              </div>
              <div className="mobile-selected-dock-actions">
                <button
                  type="button"
                  onClick={() => setIsMobileInspectOpen(true)}
                >
                  {t("selected.mobileDockDetails")}
                </button>
                {canShowSelectedNodeConnections ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleShowNodeConnections(resolvedSelectedNode.id)
                    }
                  >
                    {isConnectionsView
                      ? t("selected.mobileDockGraphing")
                      : t("selected.mobileDockConnections")}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setIsTransfersModalOpen(true);
                    triggerMotionCue("modal");
                  }}
                >
                  {t("selected.mobileDockTxns")}
                </button>
              </div>
            </div>
          ) : null}
          <div className="map-hint">
            <span className="map-hint-text">{t("canvas.helpHint")}</span>
            {footerMapStatus ? (
              <span className="map-hint-text map-hint-status">
                {isAddressGraphFallbackVisible ? (
                  <span
                    className="map-hint-badge map-hint-badge-warning"
                    title="Address graph API failed, so this view is derived from the token-wide graph around the requested wallet."
                  >
                    {t("canvas.fallbackView")}
                  </span>
                ) : null}
                <span>{footerMapStatus}</span>
              </span>
            ) : null}
            <div className="map-zoom-controls">
              <button
                type="button"
                className="map-hint-zoom-btn"
                onClick={() => bubbleMapActionsRef.current?.zoomIn?.()}
                aria-label={t("canvas.zoomInAria")}
                title={t("canvas.zoomInAria")}
              >
                +
              </button>
              <button
                type="button"
                className="map-hint-zoom-btn"
                onClick={() => bubbleMapActionsRef.current?.zoomOut?.()}
                aria-label={t("canvas.zoomOutAria")}
                title={t("canvas.zoomOutAria")}
              >
                −
              </button>
              <button
                type="button"
                className="map-hint-fit-btn"
                onClick={() => bubbleMapActionsRef.current?.fitToView?.()}
                aria-label={t("canvas.fitToViewLabel")}
                title={t("canvas.fitAllTitle")}
              >
                <span aria-hidden="true">⊡</span>
                <span className="map-hint-fit-label">
                  {" "}
                  {t("canvas.fitToViewLabel")}
                </span>
              </button>
            </div>
          </div>
          {isMobileViewport &&
          !isMobileStatsOpen &&
          !resolvedSelectedNode &&
          !isFocusMode ? (
            <button
              type="button"
              className="mobile-insights-dock-btn"
              onClick={() => {
                setIsMobileInspectOpen(false);
                setIsMobileStatsOpen(true);
              }}
              aria-label={t("stats.openInsightsDrawer")}
              aria-expanded={false}
            >
              <span className="mobile-insights-dock-handle" aria-hidden="true" />
              <span className="mobile-insights-dock-row">
                <strong>{t("stats.insightsTitle")}</strong>
                <span className="mobile-insights-dock-meta">
                  {t("stats.insightsDockMeta", {
                    count: renderedGraphNodes.length.toLocaleString(),
                    pct: Number(
                      executiveSummary?.concentrationTop10 || 0,
                    ).toFixed(0),
                  })}
                </span>
                <span
                  className="mobile-insights-dock-chevron"
                  aria-hidden="true"
                >
                  ▲
                </span>
              </span>
            </button>
          ) : null}
        </div>
        {isMobileViewport && isMobileStatsOpen && !isFocusMode ? (
          <div
            className="mobile-stats-scrim"
            onClick={() => setIsMobileStatsOpen(false)}
            aria-hidden="true"
          />
        ) : null}
        <StatsPanel
          holders={filteredNodes}
          summaryHolders={displaySummaryNodes}
          topMovers={currentTokenTopMovers}
          topMoversLoading={isTokenTopMoversLoading}
          tokenInfo={activeTokenInfo}
          availableTokens={availableTokenSymbols}
          tokenIconSet={tokenIconSet}
          saturnTokenSet={saturnTokenSet}
          selectedTokenSymbol={selectedTokenSymbol}
          onTokenChange={setSelectedTokenSymbol}
          tokenSelectorStatus={localizedTokenSelectorStatus}
          selectedNode={resolvedSelectedNode}
          onNodeSelect={handleSelectAndFocusNode}
          copiedAddress={copiedAddress}
          onCopyAddress={handleCopyAddress}
          onOpenTransactions={() => {
            setIsTransfersModalOpen(true);
            triggerMotionCue("modal");
          }}
          isConnectionsView={isConnectionsView}
          onClearConnections={handleClearConnections}
          canShowConnections={canShowSelectedNodeConnections}
          onShowConnections={() =>
            handleShowNodeConnections(resolvedSelectedNode?.id)
          }
          onShowConnectionsForAddress={handleShowNodeConnections}
          connectionMinAmount={connectionMinAmount}
          onConnectionMinAmountChange={setConnectionMinAmount}
          onRefreshConnections={handleResetConnectionMinimum}
          connectionMinPresets={connectionMinPresets}
          isMobileViewport={isMobileViewport}
          colorTheme={colorTheme}
          mapLensMode={mapLensMode}
          onMapLensChange={handleMapLensChange}
          lensOverlay={lensOverlay}
          isLensDisabled={hasTraceDbPathsGraph}
          activeLegendFilter={activeHolderTypeFilter}
          onLegendFilterChange={(typeKey) =>
            setActiveHolderTypeFilter((current) =>
              current === typeKey ? "" : typeKey,
            )
          }
          isCollapsed={effectiveStatsCollapsed}
          onToggleCollapse={() => {
            if (isMobileViewport) {
              setIsMobileStatsOpen((open) => !open);
              return;
            }
            if (isFocusMode) {
              setIsFocusMode(false);
              setIsStatsCollapsed(false);
              return;
            }
            setIsStatsCollapsed((collapsed) => !collapsed);
          }}
          isLoading={isMapLoading}
          executiveSummary={executiveSummary}
          mapDataStatus={mapDataStatus}
          onRetryMapLoad={handleRetryGraphLoad}
          topMoversHorizon={topMoversHorizon}
          onTopMoversHorizonChange={setTopMoversHorizon}
          topMoversMode={topMoversMode}
          onTopMoversModeChange={setTopMoversMode}
          isTokenMenuOpen={isTokenPickerOpen}
          onOpenTokenPicker={() => setIsTokenPickerOpen(true)}
          onCloseTokenPicker={() => setIsTokenPickerOpen(false)}
          watchlist={watchlist}
          onRemoveWatchlist={(addr) => {
            removeFromWatchlist(addr);
            showToast("Removed wallet from Watchlist");
          }}
          onJumpToWalletAddress={handleShowNodeConnections}
          investigations={investigations}
          onDismissInvestigations={dismissInvestigations}
          onTryInspectWhale={() => {
            if (topHolderNode) handleSelectAndFocusNode(topHolderNode);
          }}
          onTryTracePath={() => {
            setSearchedRootAddress("");
            setIsConnectionsView(false);
            setConnectionsGraphContext(null);
            setConnectionMinAmount("");
            setIsTraceToolOpen(true);
          }}
          onTryCompare={() => setIsCompareModeOpen(true)}
          analyticsHealthSummary={statsPanelAnalyticsSummary?.health || null}
          analyticsFlowsSummary={statsPanelAnalyticsSummary?.flows || null}
          onOpenAnalyticsTab={handleOpenAnalyticsTab}
        />
      </div>
      {isTransfersModalOpen ? (
        <Suspense
          fallback={
            <div
              className="map-modal-lazy-fallback"
              role="status"
              aria-live="polite"
            >
              Loading transactions…
            </div>
          }
        >
          <TransactionsModal
            isOpen={isTransfersModalOpen}
            selectedNode={selectedNode}
            closeTransfersModal={closeTransfersModal}
            isSelectedNodeTransactionsLoading={isSelectedNodeTransactionsLoading}
            selectedNodeApiTransactionsError={selectedNodeApiTransactionsError}
            isTransactionsExporting={isTransactionsExporting}
            transactionsExportStatus={transactionsExportStatus}
            exportMenuRef={exportMenuRef}
            isExportMenuOpen={isExportMenuOpen}
            setIsExportMenuOpen={setIsExportMenuOpen}
            exportTransactions={exportTransactions}
            resetAllTransactionFilters={resetAllTransactionFilters}
            dirFilterRef={dirFilterRef}
            counterpartyFilterRef={counterpartyFilterRef}
            timeFilterRef={timeFilterRef}
            amountFilterRef={amountFilterRef}
            usdFilterRef={usdFilterRef}
            activeTransactionFilter={activeTransactionFilter}
            setActiveTransactionFilter={setActiveTransactionFilter}
            hasDirFilter={hasDirFilter}
            hasCounterpartyFilter={hasCounterpartyFilter}
            hasTimeFilter={hasTimeFilter}
            hasAmountFilter={hasAmountFilter}
            hasUsdFilter={hasUsdFilter}
            transactionDirFilter={transactionDirFilter}
            setTransactionDirFilter={setTransactionDirFilter}
            transactionEventKindFilter={transactionEventKindFilter}
            setTransactionEventKindFilter={setTransactionEventKindFilter}
            transactionIncludeGasFees={transactionIncludeGasFees}
            setTransactionIncludeGasFees={setTransactionIncludeGasFees}
            transactionCounterpartyFilter={transactionCounterpartyFilter}
            setTransactionCounterpartyFilter={setTransactionCounterpartyFilter}
            transactionStartTime={transactionStartTime}
            setTransactionStartTime={setTransactionStartTime}
            transactionEndTime={transactionEndTime}
            setTransactionEndTime={setTransactionEndTime}
            transactionMinAmount={transactionMinAmount}
            setTransactionMinAmount={setTransactionMinAmount}
            transactionMaxAmount={transactionMaxAmount}
            setTransactionMaxAmount={setTransactionMaxAmount}
            transactionMinUsd={transactionMinUsd}
            setTransactionMinUsd={setTransactionMinUsd}
            transactionMaxUsd={transactionMaxUsd}
            setTransactionMaxUsd={setTransactionMaxUsd}
            transactionSortBy={transactionSortBy}
            transactionSortDirection={transactionSortDirection}
            handleTransactionSortToggle={handleTransactionSortToggle}
            filteredTransactions={filteredTransactions}
            pagedTransactions={pagedTransactions}
            nodeById={nodeById}
            setSelectedNode={setSelectedNode}
            onFocusNode={handleSelectAndFocusNode}
            handleCopyAddress={handleCopyAddress}
            copiedAddress={copiedAddress}
            explorerBase={PHANTASMA_EXPLORER_BASE}
            fmtTokenAmount={fmtTokenAmount}
            fmtUsdAmount={fmtUsdAmount}
            handleCopyTransactionHash={handleCopyTransactionHash}
            copiedTxHash={copiedTxHash}
            txExplorerBase={PHANTASMA_TX_EXPLORER_BASE}
            transactionPageCount={transactionPageCount}
            setTransactionPage={setTransactionPage}
            transactionPage={transactionPage}
            totalTransactionCount={totalTransactionCount}
          />
        </Suspense>
      ) : null}
      {isAnalyticsOpen ? (
        <Suspense
          fallback={
            <div
              className="map-modal-lazy-fallback"
              role="status"
              aria-live="polite"
            >
              {t("loading.loadingAnalytics")}
            </div>
          }
        >
          <AnalyticsModal
            isOpen={isAnalyticsOpen}
            onClose={() => setIsAnalyticsOpen(false)}
            selectedTokenSymbol={selectedTokenSymbol}
            tokenIconUrl={activeTokenInfo.iconUrl}
            hasOnChainIcon={Boolean(tokenIconSet?.has(selectedTokenSymbol))}
            tokenPrice={activeTokenInfo.price}
            activeTab={analyticsActiveTab}
            onTabChange={setAnalyticsActiveTab}
            windowDays={analyticsWindowDays}
            onWindowDaysChange={setAnalyticsWindowDays}
            healthData={currentAnalyticsData?.health || null}
            flowsData={currentAnalyticsData?.flows || null}
            networkData={currentAnalyticsNetworkData}
            includeContracts={analyticsIncludeContracts}
            onIncludeContractsChange={setAnalyticsIncludeContracts}
            tokenIconSet={tokenIconSet}
            isLoading={isAnalyticsLoading}
            errorMessage={analyticsError}
            onRetry={() => setAnalyticsRefreshNonce((n) => n + 1)}
            onLocateAddress={handleAnalyticsLocateAddress}
            onOpenAddressTransactions={handleAnalyticsOpenAddressTx}
            onSwitchToken={(sym) => {
              const clean = String(sym || "").trim().toUpperCase();
              if (clean) setSelectedTokenSymbol(clean);
            }}
            onSwitchTokenAndLocateAddress={handleSwitchTokenAndLocateAddress}
          />
        </Suspense>
      ) : null}
      <TranslatePromptBanner />
      <ToastBanner message={toastMessage} />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}
