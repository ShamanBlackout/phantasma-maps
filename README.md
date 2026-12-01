PHANTASMA-MAPS(1)

NAME
phantasma-maps - React and D3 holder-map explorer for Phantasma token distribution, wallet relationships, live token metadata, and backend sync state.

SYNOPSIS
npm install
npm run start:dev
npm run build
npm run start:prod
npm run build:prod

DESCRIPTION
phantasma-maps is a single-page React application that renders a token holder graph as an interactive bubble map. The UI is designed around three concurrent data streams:

    1. Token graph data from the PhantasmaMaps API.
    2. Token metadata and live market pricing.
    3. Backend sync status for the chain ingestion pipeline.

    The application prefers live API data. If the API is unavailable at runtime, the app can fall back to structured mock datasets defined in src/data/mockData.js. The fallback is intended for resilience during development, not as a source of truth.

    The main screen is composed of three functional regions:

    1. Header: search, theme selection, block-sync status, and price display.
    2. Bubble map: D3-driven graph visualization with hover, selection, drag, zoom, and fit-to-view behavior.
    3. Stats panel: token metadata, legend filtering, holder summaries, selected-node details, and connection controls.

INTERACTION MODEL
The top shell now includes fast-access controls for command/search workflows and advanced analysis features:

    1. Command palette for high-frequency actions.
    2. Saved views for restoring named analysis context.
    3. Compare mode for token snapshot comparison.
    4. Export presets for visible graph, holders, and filtered transaction datasets.
    5. Diagnostics panel for source/sync/update details.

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
    2. App reads localStorage for the persisted theme, selected token, and stats-panel state.
    3. App requests the tracked token list from GET /tokens.
    4. App requests metadata for the selected token from GET /tokens/:symbol/metadata.
    5. App requests graph data from either:
    	 GET /graph/token/:symbol
    	 or
    	 GET /graph/address/:address?token=:symbol&depth=:depth&edgeLimit=:limit
    6. App requests backend sync progress from GET /sync-status on a polling interval.
    7. If the selected token is SOUL, App polls the maps API /prices route, falling back to CoinGecko and then the Phantasma explorer when the API is unreachable.

    Once graph data is loaded, App normalizes balances, converts API payloads into D3-friendly nodes and links, applies search and legend filters, and passes the filtered graph into BubbleMap.
    Metadata and supply polling update the displayed shares without re-fetching the graph or clearing the selected wallet.
    Top-mover balance comparisons use the API's baselineBalance together with latestBalance and deltaBalance.
    Nonzero token and USD amounts below 0.01 use scientific notation rather than rounding to zero; exports retain the numeric values.
    Enhanced graphs show each bidirectional wallet connection once, with already-normalized volume. Connection volume never substitutes for a wallet balance; unknown counterparty balances use zero until known.

DATA FLOW
Live graph path:

    1. App builds the correct endpoint for the selected token and optional root address.
    2. The raw API graph payload is normalized by buildGraphDataFromApi().
    3. If a root address is active, App attempts to fetch paginated transactions for that address.
    4. If transaction history is available, App uses buildConnectionsGraphFromTransactions() to construct a focused network around the selected wallet.
    5. If transaction history is unavailable, App falls back to buildNeighborFocusedGraph() using the loaded graph payload.
    6. The final nodes and links are rendered by BubbleMap and summarized by StatsPanel.

    Search behavior:

    1. If the search input matches a wallet-address pattern, the graph is re-rooted around that address.
    2. Otherwise, the search input is treated as a text filter against node id, label, and shortened address.

    Connection behavior:

    1. Selecting a node enables Show Connections when more direct wallet activity exists than is visible in the currently filtered graph.
    2. Triggering Show Connections focuses the app on the selected wallet and switches the graph into connection mode.
    3. Clear Connections resets the graph to the default token view or configured root address.

    Transactions behavior:

    1. Selecting a node loads paginated address transactions from the API.
    2. If the transaction endpoint fails, the app synthesizes graph-derived transactions from visible links.
    3. The transaction modal supports filtering by direction, counterparty, time range, token amount, and USD value.
    4. Filtered transactions can be exported to JSON or CSV.
    5. Shared URLs restore txdir (from/to) and txcp (counterparty) when the linked node wallet is loaded.
    6. The modal Export button and its menu wait until transaction loading finishes, including retries and graph-derived fallback.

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
The frontend expects the backend to expose the following routes:

    GET /tokens
    	Returns tracked token symbols.

    GET /tokens/:tokenSymbol/metadata
    	Returns token metadata, decimals, max supply, and current supply.

    GET /graph/token/:tokenSymbol
    	Returns a token-wide holder graph.

    GET /graph/address/:address?token=:symbol&depth=:depth&edgeLimit=:limit
    	Returns a root-address-focused graph.

    GET /transactions?token=:symbol&address=:address&page=:page&pageSize=:size
    	Returns paginated address transactions.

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
    	Normal SOUL price poll interval (default 300000).

    REACT_APP_SOUL_PRICE_MAX_BACKOFF_MS
    	Maximum retry interval after quote failures or rate limiting (default 600000).

    REACT_APP_SOUL_PRICE_API_URL
    	Direct CoinGecko endpoint for SOUL pricing, used only when the maps API /prices route is unreachable.

    REACT_APP_TRACKED_TOKEN_PRICES_API_URL
    	Direct SaturnX fallback for non-SOUL token prices (used only when the maps API /prices route is unreachable).

    REACT_APP_TRACKED_TOKEN_PRICE_NETWORK
    	Network query parameter for the SaturnX fallback (default mainnet).

    REACT_APP_PHANTASMA_EXPLORER_TOKEN_API_URL
    	Direct Phantasma explorer token endpoint used as the last price fallback.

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

    src/api/apiErrors.js
    	Normalizes API failures into status/error records and detects token-not-found responses.

    src/graph/graphBuilders.js
    	Builds top-holder and connection graphs, caps graphs for display, and provides mock graph data.

    src/graph/tokenSnapshots.js
    	Captures, normalizes, and stores per-token snapshots used by the compare view.

    src/lib/format.js
    	Number, percentage, UTC date, CSV, and export-filename formatting plus address/integer validation.

    src/lib/color.js
    	Deterministic hue hashing and HSL-to-RGB conversion for trace-path colors.

    src/lib/walletTransactions.js
    	Shared transaction filter building, API-transaction row mapping, and CSV export helpers for the transactions modal and export presets.

    src/lib/download.js
    	Client-side blob download helper used by all exports.

    src/components/Header.jsx
    	Header UI for search, theme selection, sync badge, and price display.

    src/components/BubbleMap.jsx
    	D3 visualization engine for nodes, links, zoom, drag, hover, and fit-to-view behavior.

    src/components/StatsPanel.jsx
    	Token summary, legend controls, selected-node details, and holder list.

    src/components/AppShellBar.jsx
    	Toolbar under the header: view status, command palette, saved views, compare, diagnostics, export presets, trace, and the "Enhance graph" action.

    src/components/SavedViewsPopout.jsx, ComparePopout.jsx, DiagnosticsPopout.jsx, ExportPresetsPopout.jsx
    	Popouts opened from the shell bar.

    src/components/CommandPalette.jsx
    	Searchable command list opened with Ctrl/Cmd+K.

    src/components/WelcomeDialog.jsx, TourPanel.jsx
    	First-run skill picker and the guided tour panel.

    src/components/TraceToolForm.jsx, TraceLegend.jsx
    	Trace-path search form and the draggable legend of found paths.

    src/components/MapLoadingOverlay.jsx
    	Staged loading overlay shown while the graph loads.

    src/components/MobileInspectSheet.jsx
    	Bottom sheet with selected-wallet details on mobile viewports.

    src/data/mockData.js
    	Mock token datasets and helper functions used when live API data is unavailable.

    src/data/onboardingSteps.js
    	Guided tour steps (title, detail, tip, and the UI target each step highlights).

    src/hooks/useUrlState.js
    	Reads the initial view from the query string and keeps the address bar in sync with it.

    src/hooks/useTokenMetadataPolling.js, useAvailableTokens.js, useTokenTopMovers.js
    	Load token metadata (polled), the tracked-token list, and analytics top movers for the selected token.

    src/hooks/useTokenGraphLoader.js
    	Loads the token or wallet graph (with connection mode, enrichment, and mock fallback) and drives the loading overlay state.

    src/hooks/useMapLoadingPhase.js
    	Advances the loading overlay through its phases with a minimum display time per phase.

    src/hooks/useSoulPricePolling.js, useTrackedTokenPrice.js, useSyncStatusPolling.js
    	Poll SOUL pricing (with backoff), the selected token's quote, and backend sync progress.

    src/hooks/useSelectedNodeTransactions.js, useSelectedNodeActivity.js
    	Load the selected wallet's paginated transactions and its activity sparkline.

    src/hooks/useTraceDbPaths.js, useCompareSnapshot.js, usePopoutDismissal.js
    	Fetch directed trace paths (funds moving from the source wallet to the destination wallet, up to 8 hops, with per-hop transfers), load the compare-token snapshot, and close shell popouts on an outside click.

    src/hooks/useActiveTokenInfo.js, useExecutiveSummary.js, useMapRecoveryState.js
    	Derive the merged token info (API metadata, live price, supply), the StatsPanel executive summary, and the empty/error map recovery message.

    src/hooks/useSelectedNodeTransfers.js, useFilteredTransactions.js
    	Derive the selected wallet's transfer list, then apply the modal's direction, counterparty, time, amount, and USD filters and sort order.

    src/hooks/useCommandPaletteActions.js
    	Build the command palette's action list.

    src/theme/holderPalettes.js
    	Color palettes and graph styling presets by theme.

    src/App.test.jsx
    Targeted app-shell smoke test for the current React UI.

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
The app supports dark, light, ghost-blue, and kcal-red visual themes. Theme state is persisted locally.

    Search
    	Search accepts either wallet addresses or general text. Address searches re-root the graph. Text searches filter the currently loaded graph.

    Sync pill
    	The Block Sync pill shows processed block height versus current chain head plus the timestamp of the last backend sync update.

    Connection focus
    	Connection mode is wallet-centric and can be built from paginated transactions even when the address graph payload is insufficiently detailed by itself.

    Shareable URLs
    	The query string tracks the current view (token, node, address, view, q, legend, density, txdir, txcp, tfrom, tto, tpath) via history.replaceState, so copying the address bar reproduces it.

    Mobile behavior
    	On mobile, the layout stacks vertically, pan hints remain available, and the stats panel becomes full width below the graph.

LOCAL STORAGE KEYS
phantasma-maps:stats-panel-collapsed
Persists whether the stats panel is collapsed.

    phantasma-maps:color-theme
    	Persists the active color theme.

    phantasma-maps:selected-token-symbol
    	Persists the selected tracked token.

KNOWN LIMITATIONS
The test harness is intentionally lightweight and mocks BubbleMap plus several browser APIs, so it validates app-shell behavior rather than D3 rendering fidelity.

    SOUL price polling is the only live market feed implemented. Other tokens display market data only when mock fallback supplies it.

    Mock fallback is triggered when the graph request returns status 0, which typically indicates network or CORS failure from the browser.

DEVELOPER NOTES
When adding a new token data source, update the API so that /tokens, /tokens/:symbol/metadata, /graph/token/:symbol, and /transactions all remain shape-compatible with the current frontend assumptions.

    When changing graph payloads, preserve these fields unless the frontend is updated in lockstep:

    nodes[].address
    nodes[].label
    nodes[].balance
    edges[].fromAddress
    edges[].toAddress
    edges[].amount
    edges[].txHash
    totalSupply

    When adjusting styling, keep the mobile header rules in sync with header-meta and header-sync, since the sync pill is one of the first places to overflow on narrow viewports.

SEE ALSO
The companion backend repository PhantasmaMaps-api, which provides the graph, metadata, transactions, and sync endpoints consumed by this frontend.
