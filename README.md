PHANTASMA-MAPS(1)

NAME
phantasma-maps - React and D3 token holder-map explorer for Phantasma token distribution, directional wallet relationships, analytics, live token metadata, and backend sync state.

SYNOPSIS
npm install
npm run start:dev
npm run build
npm run start:prod
npm run build:prod

DESCRIPTION
phantasma-maps is a single-page React application that visualizes Phantasma token distribution and wallet relationships across dual viewport-adapted canvases fed by concurrent data streams:

    1. Token graph, directional wallet connections, and analytics intelligence from the PhantasmaMaps API.
    2. Server-side token metadata, multi-source pricing, and live Saturn DEX trades.
    3. Backend sync status for the chain ingestion pipeline.

    The application prefers live API data. If the API is unavailable at runtime, the app can fall back to structured mock datasets defined in src/data/mockData.js. The fallback is intended for resilience during development, not as a source of truth.

    The main screen is composed of these functional regions:

    1. Saturn trade banner: live Saturn DEX trade ticker with a direct Swap on Saturn deep link for the active token.
    2. Header: search, theme skin selector, block-sync status badge, and active token price display.
    3. App shell bar: view context indicator, Analytics trigger, Compare mode, Saved Views, Trace Paths, Enhance graph, and a More menu (Export Presets, Diagnostics, Command Palette).
    4. Map canvas:
       - Desktop (> 768px): Concentric Orbital Radar with Tactical Polygon Nodes (src/components/BubbleMap.jsx, src/graph/orbitalLayout.js), directed transfer arcs with lateral separation for opposing flows, hover, selection, drag, zoom, and fit-to-view behavior.
       - Mobile (<= 768px): Finviz-style Treemap + Transfer Flow Overlay (src/components/MobileTreemapMap.jsx, src/graph/treemapLayout.js) with native vertical scrolling at 1x zoom, pinch-to-zoom, cluster filter pills, and a non-blocking bottom selection dock (full details sheet opens on Details).
    5. Stats panel: token metadata summary, side-by-side Analytics shortcut pills (Token Health, DEX & Flows), legend filtering, top holders, and selected-node Wallet Intelligence card.

INTERACTION MODEL
The top shell provides fast-access controls for search, visualization, and deep analysis workflows:

    1. Command palette (Ctrl+K) for high-frequency actions.
    2. Analytics modal (3 tabs: Token Health, Exchange & DEX Flows, Network & Overlap).
    3. Wallet Intelligence inside the selected-node card: Centrality/Rank/Partners strip, clickable Also holds cross-token portfolio chips, collapsible Label history, 30-day activity sparkline, watchlist starring, custom wallet aliases, and Transaction History modal.
    4. Trace paths tool for tracing directed multi-hop fund flows between source and destination wallets.
    5. Saved views for restoring named analysis context.
    6. Compare mode for token snapshot comparison.
    7. More menu housing Export presets (visible graph, holders, and filtered transactions) and Diagnostics panel (source/sync/update details).
    8. Saturn DEX deep links pointing to https://ops.saturnx.cc/trade?from=<selected>&to=<counterpart>.

    Header sync intentionally shows high-level health/status only. Detailed diagnostics are shown in the Diagnostics panel rather than duplicated in the header.

KEYBOARD SHORTCUTS
The app provides direct keyboard navigation for common actions:

    /         Focus search input.
    Ctrl+K    Open command palette.
    ?         Open shortcuts legend.
    G         Fit graph to viewport.
    F         Toggle Focus Mode.
    Esc       Close overlays and active popouts.

RUNTIME OVERVIEW
Application startup proceeds in this order:

    1. React mounts App from src/index.jsx.
    2. App reads localStorage for the persisted theme skin, selected token, watchlist, custom aliases, and panel state.
    3. App requests the tracked token list (including Saturn-listed symbols) from GET /tokens.
    4. App requests metadata for the selected token from GET /tokens/:symbol/metadata.
    5. App requests graph data from either:
         GET /graph/token/:symbol
         or
         GET /graph/address/:address?token=:symbol&depth=:depth&edgeLimit=:limit
    6. App requests backend sync progress from GET /sync-status on a polling interval.
    7. App polls GET /prices/:symbol for the selected token (server-side CoinGecko/SaturnX/Explorer aggregation, with client-side fallbacks when unreachable) and GET /saturn/trades for recent DEX trades.
    8. Secondary Analytics modal endpoints (/analytics/tokens/:symbol/health, /flows, /network) load lazily when the modal opens, while per-wallet enrichment (/tokens/:symbol/activity/:address and /tokens/:symbol/wallet-intel/:address) fetches non-blockingly when a node is selected.

    Once graph data is loaded, App normalizes balances, converts API payloads into graph nodes and directed links, applies search and legend filters, and passes the filtered graph into BubbleMap (which delegates to MobileTreemapMap on <= 768px viewports).
    Metadata and supply polling update the displayed shares without re-fetching the graph or clearing the selected wallet.
    Top-mover balance comparisons use the API's baselineBalance together with latestBalance and deltaBalance.
    Nonzero token and USD amounts below 0.01 use scientific notation rather than rounding to zero; exports retain the numeric values.
    Connection graphs emit directional edges (counterparty -> root for inbound flow, root -> counterparty for outbound flow, and two laterally separated arcs for two-way flow), reserving dual-end arrowheads only for legacy undirected payloads. Connection volume never substitutes for a wallet balance; unknown counterparty balances use zero until known.

DATA FLOW
Live graph path:

    1. App builds the correct endpoint for the selected token and optional root address.
    2. The raw API graph payload is normalized by buildGraphDataFromApi().
    3. If a root address is active, App prefers GET /connections/address/:address?token=:symbol (using buildConnectionsGraphFromConnections() with directional sentVolume/receivedVolume/sentCount/receivedCount) and falls back to paginated transactions or buildNeighborFocusedGraph() when needed.
    4. The final nodes and directed links are rendered by BubbleMap (Desktop Orbital Radar) or MobileTreemapMap (Mobile Treemap) and summarized by StatsPanel.

    Search behavior:

    1. If the search input matches a wallet-address pattern, the graph is re-rooted around that address.
    2. Otherwise, the search input is treated as a text filter against node id, label, custom alias, and shortened address.

    Connection behavior:

    1. Selecting a node enables Show Connections when more direct wallet activity exists than is visible in the currently filtered graph.
    2. Triggering Show Connections focuses the app on the selected wallet and switches the graph into directional connection mode.
    3. Clear Connections resets the graph to the default token view or configured root address.

    Transactions behavior:

    1. Selecting a node loads paginated address transactions from the API (GET /transactions).
    2. If the transaction endpoint fails, the app synthesizes graph-derived transactions from visible links.
    3. The transaction modal supports filtering by eventKind / includeGasFees (KCAL gas_fee entries excluded by default unless enabled), direction, counterparty, time range, token amount, and USD value.
    4. Filtered transactions can be exported to JSON or CSV (with "Direction","Counterparty","Address" as the leading CSV columns).
    5. Shared URLs restore txdir (from/to) and txcp (counterparty) when the linked node wallet is loaded.
    6. The modal Export button and its menu wait until transaction loading finishes, including retries and graph-derived fallback.

    Analytics & Wallet Intelligence behavior:

    1. Opening the Analytics modal (from the shell bar or StatsPanel Token Health / DEX & Flows pills) fetches GET /analytics/tokens/:symbol/health, /flows, and /network on demand across 7d, 30d, and 90d timeframes.
    2. Token Health displays Nakamoto coefficient, HHI, Gini, daily Mint vs. Burn vs. Net Issuance charts (excluding KCAL gas_fee noise), Holder Size Distribution, Dormancy/HODL Waves, and transfer velocity.
    3. Exchange & DEX Flows displays Saturn DEX buy/sell/swapper activity, exchange and treasury net flows, entity breakdown, and a Whale Alert Feed.
    4. Network & Overlap displays Cross-Token Holder Overlap, Recent Label Transitions, Network Centrality & Key Hubs, and Multi-Token Whales, with an Include contracts toggle.
    5. Selecting a wallet fetches GET /tokens/:symbol/activity/:address (30-day UTC-padded sparkline) and GET /tokens/:symbol/wallet-intel/:address (centrality score/rank/partners, clickable Also holds cross-token portfolio chips that switch token and locate the wallet, and collapsible Label history).

    Compare behavior:

    1. Compare mode builds full-token snapshots for both Current and Selected tokens from the token-wide graph path rather than the currently visible, filtered map.
    2. Snapshot metrics include wallet count, link count, Top 10 concentration, and Top wallet share.
    3. Percentage denominator priority is:
       metadata current supply from GET /tokens/:tokenSymbol/metadata,
       then graph totalSupply from GET /graph/token/:tokenSymbol,
       then discovered node-sum fallback.
    4. This denominator order keeps compare percentages aligned with the supply basis used in token metadata views and prevents inflated percentages when graph payload totals are partial.
    5. If live compare snapshot fetch fails, the app uses mock snapshot fallback data when available and surfaces fallback status in compare messaging.

API CONTRACT
The frontend consumes the following PhantasmaMaps-api endpoints:

    GET /tokens
    	Returns tracked token symbols, available icon symbols, and Saturn-listed symbols.

    GET /tokens/:tokenSymbol/metadata
    	Returns token metadata, decimals, max supply, and current supply.

    GET /tokens/:tokenSymbol/icon
    	Returns a cached token logo image for TokenIcon when available.

    GET /prices/:tokenSymbol
    	Returns server-cached USD quote and 24h change for the active token.

    GET /saturn/trades?token=:symbol&limit=:limit
    	Returns recent Saturn DEX swaps/orders (live SaturnX or on-chain pool fallback).

    GET /graph/token/:tokenSymbol
    	Returns a token-wide holder graph (alongside /staged and /max variants).

    GET /graph/address/:address?token=:symbol&depth=:depth&edgeLimit=:limit
    	Returns a root-address-focused graph (and /staged variant).

    GET /connections/address/:address?token=:symbol&limit=:limit
    	Returns counterparty connections with directional sent/received volumes and counts.

    GET /trace/paths?token=:symbol&from=:from&to=:to
    	Returns directed multi-hop fund-flow paths between two wallets.

    GET /transactions?token=:symbol&address=:address&eventKind=:kind&includeGasFees=:bool&page=:page&pageSize=:size
    	Returns paginated address transactions with eventKind/gas-fee and value filters.

    GET /tokens/:tokenSymbol/activity/:address
    	Returns 30-day wallet daily activity buckets and directional totals for sparkline rendering.

    GET /tokens/:tokenSymbol/wallet-intel/:address
    	Returns centrality/rank/partners, cross-token portfolio holdings, and node label history.

    GET /analytics/tokens/:tokenSymbol/health?days=:days
    	Returns decentralization metrics (Nakamoto, HHI, Gini), daily issuance, holder bands, dormancy waves, and velocity.

    GET /analytics/tokens/:tokenSymbol/flows?days=:days&limit=:limit
    	Returns Saturn DEX flows, exchange/treasury net flows, entity breakdown, and whale alerts.

    GET /analytics/tokens/:tokenSymbol/network?includeContracts=:bool&limit=:limit
    	Returns cross-token holder overlap, recent label transitions, centrality hubs, and multi-token whales.

    GET /analytics/tokens/:tokenSymbol/top-movers
    GET /analytics/tokens/:tokenSymbol/highlights
    	Returns top balance movers and 24h highlight metrics.

    GET /sync-status
    	Returns backend sync state including chainHeadBlockHeight and the internal __chain__ row used by the header sync pill.

ENVIRONMENT
The application reads these environment variables at build time. Vite exposes variables prefixed with REACT_APP_ or VITE_ to browser code and inlines their values into the bundle, so never put secrets in them. Set PUBLIC_URL to serve the app from a sub-path. Rebuild after changing any of them.

    REACT_APP_MAPS_API_BASE_URL
    	Base URL of the PhantasmaMaps API. Defaults to port 3000 on the host serving the page.

    REACT_APP_MAPS_API_TOKEN_SYMBOL
    	Initial tracked token symbol (default SOUL).

    REACT_APP_MAPS_API_GRAPH_DEPTH
    	Address graph traversal depth (default 2).

    REACT_APP_MAPS_API_GRAPH_EDGE_LIMIT
    	Maximum number of edges requested for graph loads (default 1200).

    REACT_APP_MAPS_API_GRAPH_NODE_LIMIT
    	Default node limit for graph loads (default 300).

    REACT_APP_MAPS_API_GRAPH_TOP_HOLDERS_LIMIT
    	Number of top holders requested alongside graph data (default 100).

    REACT_APP_MAPS_API_REQUEST_TIMEOUT_MS
    	Timeout for graph, metadata, token-list, and sync-status API requests (default 45000).

    REACT_APP_MAPS_API_SYNC_STATUS_POLL_INTERVAL_MS
    	Poll interval for backend sync-state refreshes (default 30000).

    REACT_APP_TOKEN_METADATA_POLL_INTERVAL_MS
    	Poll interval for token metadata refreshes (default 60000).

    REACT_APP_SOUL_PRICE_BASE_POLL_INTERVAL_MS
    	Normal price poll interval (default 300000).

    REACT_APP_SOUL_PRICE_MAX_BACKOFF_MS
    	Maximum retry interval after quote failures or rate limiting (default 600000).

    REACT_APP_SOUL_PRICE_API_URL
    	Direct CoinGecko endpoint for SOUL pricing fallback when the maps API /prices route is unreachable.

    REACT_APP_TRACKED_TOKEN_PRICES_API_URL
    	Direct SaturnX fallback for token prices when the maps API /prices route is unreachable.

    REACT_APP_TRACKED_TOKEN_PRICE_NETWORK
    	Network query parameter for the SaturnX fallback (default mainnet).

    REACT_APP_PHANTASMA_EXPLORER_TOKEN_API_URL
    	Direct Phantasma explorer token endpoint used as the last price fallback.

    REACT_APP_SATURN_SWAP_BASE_URL
    	Base trade URL used by Swap on Saturn buttons (default https://ops.saturnx.cc/trade).

    REACT_APP_PHANTASMA_EXPLORER_BASE
    	Base URL for wallet explorer links.

    REACT_APP_PHANTASMA_TX_EXPLORER_BASE
    	Base URL for transaction explorer links.

    PUBLIC_URL
    	Base path the app is served from (default /).

COMMANDS
Requires Node.js ^22.13 or ^24 (see engines in package.json).

npm run start:dev
Starts the Vite development server on PORT (default 3001).

    npm run build
    	Produces a production build in build/.

    npm run preview
    	Serves the production build locally with Vite.

    npm run start:prod
    	Runs the production-start helper in scripts/startProd.js. It builds first when build/index.html is missing or REBUILD_ON_START=true, then serves build/ with serve.

    npm run build:prod
    	Runs sammy.js and then builds the app.

    npm test
    	Runs the Vitest suite (watch mode in a terminal; use npx vitest run for a single pass).

    npm run lint
    	Runs ESLint over the project.

FILES
src/index.jsx
React entry point.

    src/App.jsx
    	Application shell: state container, effects (API polling, graph loading, price refresh), filtering, export logic, and modal orchestration.

    src/config/appConfig.js
    	Storage keys, environment parsing (VITE_/REACT_APP_ variables), API limits, map-loading thresholds, and trace-path constants.

    src/api/apiErrors.js, src/api/http.js, src/api/mapsApi.js, src/api/tokenPrices.js
    	API endpoint builders, timeout/retry HTTP helpers, error normalization, and price polling clients.

    src/graph/graphBuilders.js, src/graph/graphData.js, src/graph/layout.js
    	Builds top-holder and directional connection graphs, caps graphs for display, computes force layouts, and provides mock graph data.

    src/graph/orbitalLayout.js, src/graph/treemapLayout.js
    	Computes the desktop Concentric Orbital Radar coordinates/tiers and mobile Finviz-style Treemap rectangles/flow arcs.

    src/graph/tokenSnapshots.js
    	Captures, normalizes, and stores per-token snapshots used by the compare view.

    src/lib/format.js, src/lib/color.js, src/lib/download.js
    	Number/percentage/UTC/CSV formatting, deterministic trace-path colors, and client-side blob downloads.

    src/lib/walletTransactions.js, src/lib/walletLabels.js, src/lib/saturnLinks.js, src/lib/shareCard.js
    	Transaction filtering/CSV exports, curated entity labels, Saturn DEX trade URLs, and share-card image generation.

    src/components/SaturnTradeBanner.jsx, src/components/Header.jsx, src/components/AppShellBar.jsx
    	Live Saturn trade ticker banner, main header (search, themes, sync, price), and top workspace toolbar with More menu and Analytics trigger.

    src/components/BubbleMap.jsx, src/components/MobileTreemapMap.jsx
    	Desktop Concentric Orbital Radar + Tactical Polygon Canvas2D/D3 renderer and Mobile Finviz Treemap + Transfer Flow Overlay component.

    src/components/StatsPanel.jsx, src/components/SelectedNodeCard.jsx, src/components/MobileInspectSheet.jsx
    	Sidebar token overview (including Token Health & DEX & Flows pills), top holders, SelectedNodeCard Wallet Intelligence, and explicit mobile Details bottom sheet.

    src/components/AnalyticsModal.jsx, src/components/AnalyticsCharts.jsx
    	3-tab Analytics modal (Token Health, Exchange & DEX Flows, Network & Overlap) and reusable SVG visualizations.

    src/components/TransactionsModal.jsx, src/components/SparklineSvg.jsx, src/components/TokenIcon.jsx
    	Paginated/filtered transactions modal, 30-day UTC-padded activity sparkline, and token icon renderer.

    src/components/SavedViewsPopout.jsx, src/components/ComparePopout.jsx, src/components/DiagnosticsPopout.jsx, src/components/ExportPresetsPopout.jsx
    	Popouts opened from the shell bar and its More overflow menu.

    src/components/CommandPalette.jsx, src/components/InvestigationsCard.jsx, src/components/LiveInsightBar.jsx, src/components/ToastBanner.jsx
    	Searchable command list (Ctrl+K), investigation workflow checklists, live insight strip, and toast notifications.

    src/components/WelcomeDialog.jsx, src/components/TourPanel.jsx, src/components/TraceToolForm.jsx, src/components/TraceLegend.jsx, src/components/MapLoadingOverlay.jsx
    	First-run skill picker, guided tour, multi-hop trace-path form/legend, and staged loading overlay.

    src/data/mockData.js, src/data/onboardingSteps.js
    	Mock token datasets (fallback when live API data is unavailable) and guided tour step definitions.

    src/hooks/useUrlState.js
    	Reads the initial view from the query string and keeps the address bar in sync with it.

    src/hooks/useTokenMetadataPolling.js, src/hooks/useAvailableTokens.js, src/hooks/useTokenTopMovers.js, src/hooks/useSaturnTrades.js
    	Load token metadata, the tracked/Saturn-listed token list, top balance movers, and recent Saturn DEX trades.

    src/hooks/useTokenGraphLoader.js, src/hooks/useMapLoadingPhase.js
    	Loads the token or directional wallet graph (with connection mode, enrichment, and mock fallback) and drives loading phases.

    src/hooks/useSoulPricePolling.js, src/hooks/useTrackedTokenPrice.js, src/hooks/useSyncStatusPolling.js
    	Poll SOUL and active-token USD quotes plus backend sync progress.

    src/hooks/useSelectedNodeTransactions.js, src/hooks/useSelectedNodeActivity.js, src/hooks/useSelectedNodeIntel.js
    	Load the selected wallet's paginated transactions, 30d activity sparkline, and non-blocking Wallet Intelligence (centrality, cross-token portfolio, label history).

    src/hooks/useTraceDbPaths.js, src/hooks/useCompareSnapshot.js, src/hooks/usePopoutDismissal.js, src/hooks/useWalletPersonalization.js
    	Fetch directed multi-hop trace paths, compare snapshots, popout outside-click dismissal, and persisted watchlist/aliases.

    src/hooks/useActiveTokenInfo.js, src/hooks/useExecutiveSummary.js, src/hooks/useMapRecoveryState.js
    	Derive merged token metadata/supply/price, StatsPanel executive summary, and empty/error map recovery messages.

    src/hooks/useSelectedNodeTransfers.js, src/hooks/useFilteredTransactions.js, src/hooks/useTransactionState.js, src/hooks/useCommandPaletteActions.js
    	Derive selected-wallet transfers, apply transaction modal filters/sorting, and build command palette actions.

    src/theme/holderPalettes.js
    	Theme palettes for Dark Observatory, Light Studio Industrial, Ghost Blue Synthwave HUD, and KCAL Red Nixie Lab.

    src/styles/theme-skins.css, src/styles/analytics-modal.css, src/styles/mobile-revamp.css, src/styles/feature-polish.css, src/styles/ux-improvements.css, src/styles/onboarding.css
    	4-theme CSS tokens, Analytics modal layout, mobile treemap/dock styling, responsive polish, and onboarding styles.

    src/*.test.js(x)
    	Vitest unit and integration tests covering App, BubbleMap, MobileTreemapMap, AnalyticsModal, SelectedNodeCard, TransactionsModal, SaturnTradeBanner, SparklineSvg, TokenIcon, MapLoadingOverlay, layouts, and helpers.

    index.html
    	Vite HTML entry; loads src/index.jsx.

    vite.config.mjs
    	Vite build, dev-server, and Vitest configuration.

    eslint.config.mjs
    	ESLint flat config (recommended rules plus React hooks rules).

    scripts/startProd.js
    	Node-based production launcher.

    sammy.js
    	Startup banner script used by the production build flow.

FUNCTION INDEX

src/config/appConfig.js
parseEnvMs(raw, fallbackMs)
Reads a positive numeric environment value in milliseconds and falls back if the value is missing or invalid.

    parseEnvInt(raw, fallbackValue)
    	Reads a positive integer environment value and clamps invalid input to the fallback.

    parseEnvString(raw, fallbackValue)
    	Reads and trims a string environment value, removing wrapping quotes when present.

src/lib/format.js
parseTimestampMs(rawTimestamp)
Parses a timestamp into milliseconds, defaulting to now if parsing fails.

    fmtTokenAmount(n)
    	Formats token balances into compact human-readable values.

    fmtUsdAmount(n)
    	Formats USD values into compact human-readable values.

    fmtSharePct(value, currentSupply, fallbackPct)
    	Formats a wallet share percentage using supply when available.

    toUtcDateTimeInputValue(timestamp)
    	Converts a timestamp into the UTC value used by the datetime-local filter inputs.

    makeExportFileName(selectedNode, ext)
    	Creates a timestamped export filename for transaction downloads.

src/lib/walletTransactions.js
buildTransactionApiFilters(filters)
Converts the transactions modal filter inputs into GET /transactions query filters.

    mapApiTransaction(transaction, index, context)
    	Maps an API transaction into the modal row shape from the selected wallet's perspective.

    toTransactionExportRows(transactions)
    	Converts modal transaction rows into export row objects.

    transactionExportRowsToCsv(rows)
    	Serializes export rows into the transaction CSV format.

src/lib/download.js
downloadBlobFile(content, mimeType, fileName)
Triggers a client-side file download for exported content.

src/graph/graphBuilders.js
getMockTokenData(tokenSymbol)
Returns a normalized mock dataset for the requested symbol.

src/App.jsx
    parseRetryAfterMs(response)
    	Converts an HTTP Retry-After header into milliseconds when the backend or upstream rate-limits requests.

    fetchJsonWithTimeout(url, options, timeoutMs)
    	Performs a fetch with AbortController timeout handling and returns a normalized result object rather than throwing on ordinary HTTP failures.

    shortenAddress(address)
    	Converts a long address into a compact display form like XXXX...YYY.

    inferHolderType(label, pct)
    	Maps a percentage share into the app's holder-size buckets.

    normalizeAmount(rawAmount)
    	Safely coerces numeric amounts into non-negative numbers.

    applyCurrentSupplyToNodes(nodes, currentSupply)
    	Recomputes node percentage ownership using the latest current supply.

    buildGraphDataFromApi(graphPayload, decimals)
    	Transforms the backend graph response into frontend node and link structures, aggregates node stats, and calculates supply-based percentages. Uses the API's balanceNormalized/amountNormalized when present and otherwise divides raw amounts by 10^decimals.

    buildNeighborFocusedGraph(graphData, rootAddress)
    	Creates a focused graph containing only the root wallet and its immediate neighbors, with visual emphasis on the root node.

    createTokensEndpoint()
    	Builds the GET /tokens URL.

    createTokenInfoEndpoint(tokenSymbol)
    	Builds the GET /tokens/:tokenSymbol/metadata URL.

    createGraphEndpoint(tokenSymbol, rootAddress)
    	Builds either a token-wide graph endpoint or an address-focused graph endpoint.

    createTransactionsEndpoint(address, tokenSymbol, page, pageSize)
    	Builds the paginated GET /transactions URL for a wallet.

    createSyncStatusEndpoint()
    	Builds the GET /sync-status URL.

    fetchAllTransactionsForAddress(address, tokenSymbol)
    	Paginates across address transactions until the API total is satisfied or the configured page cap is reached.

    buildConnectionsGraphFromTransactions(transactions, rootAddress, fallbackGraph, currentSupply)
    	Creates a wallet-centered graph directly from transaction history, preserving known node metadata from the graph payload when available.

    App()
    	The main application component. It owns global state, handles API polling, transforms graph data, coordinates selection and filtering, manages the transfers modal, and renders Header, BubbleMap, and StatsPanel.

    fetchTokenInfo()
    Loads token metadata and supply information for the active symbol.

    fetchAvailableTokens()
    Loads the tracked token list used by the sidebar token picker.

    fetchMapGraph()
    Loads the active graph, applies address-focused connection logic when needed, and falls back to mock data on transport failure.

    scheduleNextPoll(delayMs)
    Schedules the next SOUL market-price refresh with retry backoff support.

    fetchSoulPrice()
    Refreshes SOUL market pricing from the maps API, falling back to CoinGecko (fetchCoinGeckoQuote in src/api/tokenPrices.js) and then the Phantasma explorer.

    fetchSyncStatus()
    Polls backend sync progress and updates the header block-sync pill.

    fetchSelectedNodeTransactions()
    Loads paginated transactions for the selected wallet and synthesizes graph-derived entries when the API is unavailable.

    isPotentialAddress(rawValue)
    	Checks whether a user search resembles a Phantasma wallet address.

    handleHeaderSearch(rawValue)
    	Routes the search input into either address-rooting behavior or text filtering behavior.

    handleShowNodeConnections(nodeId)
    	Switches the graph into connection mode around the specified wallet.

    handleClearConnections()
    	Resets connection mode, filters, selection, and root address.

    resetAllTransactionFilters()
    	Clears all modal-side transaction filters.

    buildExportRows()
    	Builds export rows from the filtered transactions, fetching every API page when the transactions come from the API.

    exportTransactions(format)
    	Exports filtered transactions as JSON or CSV.

    copyTextToClipboard(value)
    	Copies text using the Clipboard API with a textarea fallback.

    handleCopyAddress(address)
    	Copies a wallet address and shows temporary copied state.

    handleCopyTransactionHash(hash)
    	Copies a transaction hash and shows temporary copied state.

src/components/Header.jsx
Header(props)
Renders the top application bar with branding, search, sync state, theme selector, and token price display.

    handleSubmit(e)
    	Submits the search form and forwards the trimmed query to App.

    handleClear()
    	Clears the search box and resets the upstream search state.

src/components/BubbleMap.jsx
BubbleMap(props)
Renders the interactive D3 graph and exposes fit-to-view actions back to App.

    formatSharePct(node)
    	Formats the visible ownership percentage for a node.

    updatePanHints(nextBounds)
    	Calculates whether more graph content exists offscreen in each direction.

    schedulePanHintUpdate(nextBounds)
    	Batches pan-hint recalculation through requestAnimationFrame.

    buildGraphSignature(nextNodes, nextLinks, theme)
    	Produces a stable signature so BubbleMap can avoid expensive graph rebuilds when nothing meaningful changed.

    fitToView()
    	Computes a zoom transform that fits all visible nodes into the current viewport.

src/components/StatsPanel.jsx
fmt(n)
Formats numeric token values for compact sidebar display.

    StatsPanel(props)
    	Renders token metadata, connection controls, legend filters, selected-node details, token picker, and top holders.

    handleTokenPick(tokenSymbol)
    	Applies a token selection from the modal token picker.

    handleTokenMenuToggle(event)
    	Opens or closes the token picker and computes its animation offset.

src/theme/holderPalettes.js
getHolderPalette(theme)
Returns the wallet category color palette for the selected theme.

    getGraphThemeStyle(theme)
    	Returns the link, glow, opacity, and stroke settings for the selected theme.

src/data/mockData.js
buildFakeTransactionHash(source, target, index)
Generates deterministic fake transaction hashes for mock links.

    makeShortAddress(address)
    	Creates abbreviated mock address labels.

    buildVariantAddress(symbol, type, index)
    	Generates deterministic symbol-specific wallet ids for mock datasets.

    buildVariantDataset(config)
    	Produces a full mock token dataset by transforming the base SOUL-style holder graph into a token-specific variant.

scripts/startProd.js
run(binName, args)
Executes a local project binary from node_modules/.bin.

    runNodeScript(scriptRelativePath)
    	Executes a Node script using the active Node runtime.

sammy.js
sammy.js contains no reusable functions. It prints a startup banner used by the production flow.

UI BEHAVIOR
Themes
The app supports four named visual skins applied across HTML/CSS and Canvas2D: dark (Observatory), kcal-red (Nixie Lab), ghost-blue (Synthwave HUD), and light (Studio Industrial). Theme state is persisted locally, and .header-settings-popout remains above open Analytics/Transactions modals for live theme and display switching.

    Search
    	Search accepts either wallet addresses or general text. Address searches re-root the graph. Text searches filter the currently loaded graph by address, label, or custom alias.

    Sync pill
    	The Block Sync pill shows processed block height versus current chain head plus the timestamp of the last backend sync update.

    Connection focus
    	Connection mode is wallet-centric and prefers GET /connections/address/:address with directional sent/received metrics (falling back to paginated transactions or neighbor graph when needed).

    Shareable URLs
    	The query string tracks the current view (token, node, address, view, q, legend, density, txdir, txcp, tfrom, tto, tpath) via history.replaceState, so copying the address bar reproduces it.

    Mobile behavior
    	On mobile viewports (<= 768px), BubbleMap delegates to MobileTreemapMap (Finviz-style Treemap + Transfer Flow Overlay). Vertical scrolling passes through naturally at 1x zoom while pinch-to-zoom engages pan/zoom, cluster filter pills focus wallet tiers, tapping a tile opens the non-blocking .mobile-selected-dock quick bar, and tapping Details explicitly opens MobileInspectSheet.

LOCAL STORAGE KEYS
phantasma-maps:stats-panel-collapsed
Persists whether the stats panel is collapsed.

    phantasma-maps:color-theme
    	Persists the active visual skin (dark, light, ghost-blue, kcal-red).

    phantasma-maps:selected-token-symbol
    	Persists the selected tracked token.

    phantasma-maps:watchlist
    	Persists starred wallet addresses.

    phantasma-maps:wallet-aliases
    	Persists user-defined local wallet nicknames.

    phantasma-maps:saved-views
    	Persists named view presets created in Saved Views.

    phantasma-maps:recent-searches
    	Persists recent wallet and filter searches.

    phantasma-maps:density-mode, phantasma-maps:focus-mode, phantasma-maps:skill-level
    	Persist display density, Focus Mode state, and onboarding skill level.

KNOWN LIMITATIONS
Market quotes prioritize the backend GET /prices/:tokenSymbol aggregator (falling back to CoinGecko, SaturnX, and the Phantasma explorer); non-listed or NFT symbols without quotes show unavailable pricing unless mock fallback is active.

    Mock fallback is triggered when graph requests fail with network/CORS errors (status 0), which is intended only for local resilience when the API is unreachable.

    The Vitest suite runs in JSDOM with lightweight Canvas2D stubs and mocked API transports to verify app-shell, layout math, modal, chart, and component behavior deterministically.

DEVELOPER NOTES
When adding a new token data source, keep /tokens, /tokens/:symbol/metadata, /graph/token/:symbol, /connections/address/:address, /transactions, /tokens/:symbol/activity/:address, /tokens/:symbol/wallet-intel/:address, and /analytics/tokens/:symbol/* shape-compatible with the frontend hooks and mappers.

    When changing graph payloads, preserve these fields unless the frontend is updated in lockstep:

    nodes[].address
    nodes[].label
    nodes[].balance
    edges[].fromAddress
    edges[].toAddress
    edges[].amount
    edges[].txHash
    totalSupply

    When adjusting styling, preserve the z-index hierarchy (.header at 40 above .analytics-modal-backdrop / .transfers-modal-backdrop at 30-32), keep .app-shell-more-menu outside .app-shell-bar (to avoid backdrop-filter/overflow clipping), and test all four visual skins across desktop and mobile viewports.

SEE ALSO
The companion backend repository PhantasmaMaps-api, which provides the graph, metadata, transactions, and sync endpoints consumed by this frontend.
