import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { createGraphEndpoint } from "./api/mapsApi";
import { fetchJsonWithTimeout } from "./api/http";
import { TOKEN_METADATA_POLL_INTERVAL_MS } from "./config/appConfig";
import { buildTraceResultStatus } from "./hooks/useTraceDbPaths";

function createLargeGraphPayload(nodeCount = 305, edgeCount = 1300) {
  const nodes = Array.from({ length: nodeCount }, (_, index) => ({
    address: `P${String(index + 1).padStart(33, "A")}`,
    label: `Holder ${index + 1}`,
    balance: Math.max(1, nodeCount - index),
  }));
  const edges = Array.from({ length: edgeCount }, (_, index) => ({
    fromAddress: nodes[index % nodeCount].address,
    toAddress: nodes[(index + 1) % nodeCount].address,
    amount: 1,
    txHash: `0x${String(index + 1).padStart(8, "0")}`,
  }));

  return {
    totalSupply: nodes.reduce((sum, node) => sum + node.balance, 0),
    nodes,
    edges,
  };
}

function createMatchMedia(matches = false) {
  return (query) => ({
    matches,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  });
}

vi.mock("./components/BubbleMap", () => ({
  default: function MockBubbleMap() {
    return <div data-testid="bubble-map" />;
  },
}));

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: createMatchMedia(),
  });

  Object.defineProperty(global, "matchMedia", {
    writable: true,
    value: window.matchMedia,
  });

  class ResizeObserverMock {
    observe() {}

    unobserve() {}

    disconnect() {}
  }

  Object.defineProperty(window, "ResizeObserver", {
    writable: true,
    value: ResizeObserverMock,
  });

  window.requestAnimationFrame = (callback) => setTimeout(callback, 0);
  window.cancelAnimationFrame = (id) => clearTimeout(id);
});

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = createMatchMedia();
  global.matchMedia = window.matchMedia;

  global.fetch = vi.fn(async (input) => {
    const url = String(input);

    if (url.includes("/tokens/") && url.includes("/metadata")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          name: "Phantasma Energy",
          decimals: 0,
          maxSupplyNormalized: 1000,
          currentSupplyNormalized: 1000,
        }),
      };
    }

    if (url.endsWith("/tokens")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ items: ["SOUL", "KCAL"] }),
      };
    }

    if (url.includes("/graph/token/")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          totalSupply: 1000,
          nodes: [
            {
              address: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
              label: "Treasury",
              balance: 650,
            },
            {
              address: "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz",
              label: "Whale",
              balance: 350,
            },
          ],
          edges: [
            {
              fromAddress: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
              toAddress: "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz",
              amount: 25,
              txHash: "0xabc123",
            },
          ],
        }),
      };
    }

    if (url.includes("/sync-status")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          chainHeadBlockHeight: 200,
          items: [
            {
              tokenSymbol: "__chain__",
              lastBlockHeight: 100,
              updatedAt: "2026-04-08T12:00:00.000Z",
            },
          ],
        }),
      };
    }

    if (url.includes("coingecko")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          phantasma: {
            usd: 0.5,
            usd_24h_change: 1.25,
          },
        }),
      };
    }

    if (url.includes("/saturn/trades")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          data: { source: "onchain", items: [] },
        }),
      };
    }

    throw new Error(`Unhandled fetch in test: ${url}`);
  });
});

afterEach(() => {
  global.fetch.mockClear();
});

test("token graph requests include the configured edge limit to avoid GHOSTDOGS timeouts", () => {
  const endpoint = createGraphEndpoint("http://127.0.0.1:3000", "GHOSTDOGS", {
    rootAddress: "",
    depth: 2,
    edgeLimit: 400,
    defaultEdgeLimit: 1200,
  });

  expect(endpoint).toContain("/graph/token/GHOSTDOGS?");
  expect(endpoint).toContain("edgeLimit=400");
});

test("retries transient fetch failures with exponential backoff", async () => {
  let attempts = 0;
  global.fetch = vi.fn(async () => {
    attempts += 1;
    if (attempts < 3) {
      throw new Error("temporary network error");
    }

    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({ data: { ok: true } }),
    };
  });

  const result = await fetchJsonWithTimeout(
    "https://example.com/retry-test",
    {},
    2000,
    { maxRetries: 3, baseDelayMs: 10 },
  );

  expect(result.ok).toBe(true);
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

test("renders the current map application shell", async () => {
  render(<App />);

  expect(screen.getByRole("button", { name: /search/i })).toBeInTheDocument();
  expect(screen.getByText(/Block Sync/i)).toBeInTheDocument();
  expect(screen.getByText(/Gen3/i)).toBeInTheDocument();
  expect(screen.getByTestId("bubble-map")).toBeInTheDocument();

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });
});

test("supports envelope-style API responses", async () => {
  global.fetch.mockImplementation(async (input) => {
    const url = String(input);

    if (url.includes("/tokens/") && url.includes("/metadata")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          requestId: "req-meta-1",
          meta: { source: "live" },
          data: {
            name: "Phantasma Energy",
            decimals: 0,
            maxSupplyNormalized: 1000,
            currentSupplyNormalized: 1000,
          },
        }),
      };
    }

    if (url.endsWith("/tokens")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          requestId: "req-tokens-1",
          meta: { source: "live" },
          data: { items: ["SOUL", "KCAL"] },
        }),
      };
    }

    if (url.includes("/graph/token/")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          requestId: "req-graph-1",
          meta: { source: "live", isPartial: false },
          data: {
            totalSupply: 1000,
            nodes: [
              {
                address: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
                label: "Treasury",
                balance: 650,
              },
              {
                address: "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz",
                label: "Whale",
                balance: 350,
              },
            ],
            edges: [
              {
                fromAddress: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
                toAddress: "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz",
                amount: 25,
                txHash: "0xabc123",
              },
            ],
          },
        }),
      };
    }

    if (url.includes("/sync-status")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          requestId: "req-sync-1",
          meta: { source: "live" },
          data: {
            chainHeadBlockHeight: 200,
            items: [
              {
                tokenSymbol: "__chain__",
                lastBlockHeight: 100,
                updatedAt: "2026-04-08T12:00:00.000Z",
              },
            ],
          },
        }),
      };
    }

    if (url.includes("coingecko")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          requestId: "req-price-1",
          meta: { source: "live" },
          data: {
            phantasma: {
              usd: 0.5,
              usd_24h_change: 1.25,
            },
          },
        }),
      };
    }

    if (url.includes("/saturn/trades")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          data: { source: "onchain", items: [] },
        }),
      };
    }

    throw new Error(`Unhandled fetch in test: ${url}`);
  });

  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  expect(screen.getByTestId("bubble-map")).toBeInTheDocument();
  expect(screen.getByText(/Block Sync/i)).toBeInTheDocument();
});

test("keeps settings widgets stable under repeated interaction", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  const appRoot = container.querySelector(".app-root");
  const settingsTrigger = screen.getByRole("button", {
    name: /open graph settings/i,
  });

  await user.click(settingsTrigger);

  const themeSelect = screen.getByRole("combobox", { name: /theme/i });
  const densitySelect = screen.getByRole("combobox", { name: /density/i });

  const themeSequence = [
    { value: "light", className: "theme-light" },
    { value: "ghost-blue", className: "theme-ghost-blue" },
    { value: "kcal-red", className: "theme-kcal-red" },
    { value: "dark", className: "theme-dark" },
    { value: "light", className: "theme-light" },
    { value: "dark", className: "theme-dark" },
  ];

  for (const theme of themeSequence) {
    await user.selectOptions(themeSelect, theme.value);
    expect(themeSelect).toHaveValue(theme.value);
    expect(appRoot).toHaveClass(theme.className);
    expect(window.localStorage.getItem("phantasma-maps:color-theme")).toBe(
      theme.value,
    );
  }

  await user.selectOptions(densitySelect, "compact");
  expect(densitySelect).toHaveValue("compact");
  expect(appRoot).toHaveClass("density-compact");
  expect(window.localStorage.getItem("phantasma-maps:density-mode")).toBe(
    "compact",
  );

  await user.selectOptions(densitySelect, "comfortable");
  expect(densitySelect).toHaveValue("comfortable");
  expect(appRoot).toHaveClass("density-comfortable");
  expect(window.localStorage.getItem("phantasma-maps:density-mode")).toBe(
    "comfortable",
  );

  await user.keyboard("{Escape}");

  await waitFor(() => {
    expect(
      screen.queryByText(/Manage view controls and graph rendering density/i),
    ).not.toBeInTheDocument();
  });

  for (let index = 0; index < 6; index += 1) {
    const isCollapsing = index % 2 === 0;
    const toggle = screen.getByRole("button", {
      name: isCollapsing ? /collapse stats panel/i : /expand stats panel/i,
    });

    await user.click(toggle);

    expect(toggle).toHaveAttribute(
      "aria-expanded",
      isCollapsing ? "false" : "true",
    );
    expect(
      window.localStorage.getItem("phantasma-maps:stats-panel-collapsed"),
    ).toBe(isCollapsing ? "true" : "false");
  }

  await user.click(settingsTrigger);
  await user.click(
    screen.getByRole("button", { name: /show advanced graph controls/i }),
  );

  let edgeInput = screen.getByRole("textbox", {
    name: /visible connections/i,
  });
  let nodeInput = screen.getByRole("textbox", {
    name: /visible wallets/i,
  });

  await user.clear(edgeInput);
  await user.type(edgeInput, "1450abc");
  await user.clear(nodeInput);
  await user.type(nodeInput, "375xyz");

  expect(edgeInput).toHaveValue("1450");
  expect(nodeInput).toHaveValue("375");
  expect(
    screen.getAllByText(
      /Anything over the default may cause performance issues/i,
    ),
  ).toHaveLength(2);

  await user.click(screen.getByRole("button", { name: /apply/i }));

  await waitFor(() => {
    expect(
      screen.queryByText(/Manage view controls and graph rendering density/i),
    ).not.toBeInTheDocument();
  });

  await user.click(settingsTrigger);

  edgeInput = screen.getByRole("textbox", {
    name: /visible connections/i,
  });
  nodeInput = screen.getByRole("textbox", {
    name: /visible wallets/i,
  });

  expect(edgeInput).toHaveValue("1450");
  expect(nodeInput).toHaveValue("375");

  await user.keyboard("{Escape}");

  await waitFor(() => {
    expect(
      screen.queryByText(/Manage view controls and graph rendering density/i),
    ).not.toBeInTheDocument();
  });

  await user.click(settingsTrigger);

  edgeInput = screen.getByRole("textbox", {
    name: /visible connections/i,
  });
  nodeInput = screen.getByRole("textbox", {
    name: /visible wallets/i,
  });

  await user.clear(edgeInput);
  await user.type(edgeInput, "9999");
  await user.clear(nodeInput);
  await user.type(nodeInput, "999");
  await user.click(screen.getByRole("button", { name: /reset defaults/i }));

  await waitFor(() => {
    expect(
      screen.queryByText(/Manage view controls and graph rendering density/i),
    ).not.toBeInTheDocument();
  });

  await user.click(settingsTrigger);

  expect(
    screen.getByRole("textbox", { name: /visible connections/i }),
  ).toHaveValue("1200");
  expect(screen.getByRole("textbox", { name: /visible wallets/i })).toHaveValue(
    "300",
  );
});

test("max graph setting renders all nodes and edges for the selected token", async () => {
  const user = userEvent.setup();
  const largeGraphPayload = createLargeGraphPayload();

  global.fetch = vi.fn(async (input) => {
    const url = String(input);

    if (url.includes("/tokens/") && url.includes("/metadata")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          name: "Phantasma Energy",
          decimals: 0,
          maxSupplyNormalized: 1000,
          currentSupplyNormalized: 1000,
        }),
      };
    }

    if (url.endsWith("/tokens")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ items: ["SOUL", "KCAL"] }),
      };
    }

    if (url.includes("/graph/token/")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => largeGraphPayload,
      };
    }

    if (url.includes("/sync-status")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          chainHeadBlockHeight: 200,
          items: [
            {
              tokenSymbol: "__chain__",
              lastBlockHeight: 100,
              updatedAt: "2026-04-08T12:00:00.000Z",
            },
          ],
        }),
      };
    }

    if (url.includes("coingecko")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          phantasma: {
            usd: 0.5,
            usd_24h_change: 1.25,
          },
        }),
      };
    }

    if (url.includes("/saturn/trades")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          data: { source: "onchain", items: [] },
        }),
      };
    }

    throw new Error(`Unhandled fetch in test: ${url}`);
  });

  const { container } = render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.click(
    screen.getByRole("button", { name: /open graph settings/i }),
  );
  await user.click(
    screen.getByRole("button", { name: /show advanced graph controls/i }),
  );

  const initialRenderedStats = container.querySelectorAll(
    ".header-settings-stat strong",
  );
  const initialRenderedNodeCount = Number(
    initialRenderedStats[0].textContent.replace(/,/g, ""),
  );
  const initialRenderedEdgeCount = Number(
    initialRenderedStats[1].textContent.replace(/,/g, ""),
  );

  expect(initialRenderedNodeCount).toBeGreaterThan(0);
  expect(screen.getByRole("button", { name: /use max/i })).toBeEnabled();
  expect(screen.queryByText(/max active/i)).not.toBeInTheDocument();

  const requestCountBeforeMax = global.fetch.mock.calls.length;
  const topHoldersCallCountBeforeMax = global.fetch.mock.calls.filter(
    ([input]) => String(input).includes("/top-holders"),
  ).length;
  const connectionsCallCountBeforeMax = global.fetch.mock.calls.filter(
    ([input]) => String(input).includes("/connections/address/"),
  ).length;

  await user.click(screen.getByRole("button", { name: /use max/i }));

  await waitFor(() => {
    expect(
      screen.queryByText(/Manage view controls and graph rendering density/i),
    ).not.toBeInTheDocument();
  });
  expect(screen.getByText(/max active/i)).toBeInTheDocument();

  await user.click(
    screen.getByRole("button", { name: /open graph settings/i }),
  );

  const renderedStats = container.querySelectorAll(
    ".header-settings-stat strong",
  );
  const renderedNodeCount = Number(
    renderedStats[0].textContent.replace(/,/g, ""),
  );
  const renderedEdgeCount = Number(
    renderedStats[1].textContent.replace(/,/g, ""),
  );

  expect(renderedNodeCount).toBeGreaterThan(initialRenderedNodeCount);
  expect(renderedEdgeCount).toBeGreaterThan(initialRenderedEdgeCount);
  expect(screen.getByRole("button", { name: /max enabled/i })).toBeDisabled();

  const requestedUrlsAfterMax = global.fetch.mock.calls
    .slice(requestCountBeforeMax)
    .map(([input]) => String(input));
  expect(
    requestedUrlsAfterMax.some(
      (url) => url.includes("/graph/token/") && url.endsWith("/max"),
    ),
  ).toBe(true);
  expect(
    global.fetch.mock.calls.filter(([input]) =>
      String(input).includes("/top-holders"),
    ).length,
  ).toBe(topHoldersCallCountBeforeMax);
  expect(
    global.fetch.mock.calls.filter(([input]) =>
      String(input).includes("/connections/address/"),
    ).length,
  ).toBe(connectionsCallCountBeforeMax);
});

test("supports onboarding dismissal and search keyboard shortcut", async () => {
  const user = userEvent.setup();
  render(<App />);

  expect(
    await screen.findByText(/Welcome to the wallet graph/i),
  ).toBeInTheDocument();

  // Select "I Know My Way Around" to skip onboarding
  const skipButton = screen.getByRole("button", {
    name: /I Know My Way Around/i,
  });
  await user.click(skipButton);

  await user.keyboard("/");
  expect(document.getElementById("header-search-input")).toHaveFocus();

  await user.keyboard("{Escape}");

  await waitFor(() => {
    expect(
      screen.queryByText(/Welcome to the wallet graph/i),
    ).not.toBeInTheDocument();
  });
});

test("guided tour walks through the tutorial steps", async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.click(
    await screen.findByRole("button", { name: /I'm New Here/i }),
  );

  const tour = await screen.findByRole("dialog", {
    name: "Click Any Whale Bubble",
  });
  expect(within(tour).getByText(/Step 1 of 4/i)).toBeInTheDocument();
  expect(within(tour).getByRole("button", { name: "Previous" })).toBeDisabled();

  await user.click(within(tour).getByRole("button", { name: "Next" }));
  expect(
    screen.getByRole("dialog", { name: "Inspect Wallet & Connections" }),
  ).toBeInTheDocument();
  expect(screen.getByText(/Step 2 of 4/i)).toBeInTheDocument();
});

test("keeps the address bar in sync with the current view", async () => {
  window.history.replaceState(null, "", "/?token=KCAL&q=whale");
  render(<App />);

  await waitFor(() => {
    const params = new URLSearchParams(window.location.search);
    expect(params.get("token")).toBe("KCAL");
    expect(params.get("view")).toBe("token");
  });
  expect(new URLSearchParams(window.location.search).get("q")).toBe("whale");
});

test("restores transaction filters from the URL with the selected wallet", async () => {
  const treasury = "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF";
  const whale = "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz";
  const transactionRequests = [];
  const defaultFetch = global.fetch;
  global.fetch = vi.fn(async (input) => {
    const url = new URL(String(input));
    if (url.pathname === "/transactions") {
      transactionRequests.push(url.searchParams);
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ items: [], total: 0 }),
      };
    }
    return defaultFetch(input);
  });
  window.history.replaceState(
    null,
    "",
    `/?token=SOUL&node=${treasury}&txdir=from&txcp=${whale}`,
  );
  render(<App />);

  await waitFor(() => {
    const params = new URLSearchParams(window.location.search);
    expect(params.get("node")).toBe(treasury);
    expect(params.get("txdir")).toBe("from");
    expect(params.get("txcp")).toBe(whale);
  });
  await waitFor(() => {
    expect(transactionRequests.length).toBeGreaterThan(0);
    expect(transactionRequests.at(-1).get("address")).toBe(treasury);
    expect(transactionRequests.at(-1).get("dir")).toBe("from");
    expect(transactionRequests.at(-1).get("counterparty")).toBe(whale);
  });
});

test("keeps the graph and selection while metadata arrives and supply is polled", async () => {
  const treasury = "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF";
  let supply = 1000;
  let resolveMetadata;
  const metadataReady = new Promise((resolve) => {
    resolveMetadata = resolve;
  });
  const defaultFetch = global.fetch;
  global.fetch = vi.fn(async (input) => {
    const url = String(input);
    const response = await defaultFetch(input);
    if (url.includes("/metadata")) {
      await metadataReady;
      const payload = await response.json();
      return {
        ...response,
        json: async () => ({
          ...payload,
          decimals: 8,
          currentSupplyNormalized: supply,
        }),
      };
    }
    if (url.includes("/graph/token/")) {
      const payload = await response.json();
      return {
        ...response,
        json: async () => ({
          ...payload,
          totalSupply: payload.totalSupply * 1e8,
          nodes: payload.nodes.map((node) => ({
            ...node,
            balanceNormalized: String(node.balance),
            balance: node.balance * 1e8,
          })),
          edges: payload.edges.map((edge) => ({
            ...edge,
            amountNormalized: String(edge.amount),
            amount: edge.amount * 1e8,
          })),
        }),
      };
    }
    return response;
  });
  const timeoutSpy = vi.spyOn(window, "setTimeout");
  window.history.replaceState(null, "", `/?token=SOUL&node=${treasury}`);
  const { container, unmount } = render(<App />);

  try {
    await screen.findByRole("button", { name: "Close selected node card" });
    await act(async () => resolveMetadata());
    const selectedCard = () =>
      within(container.querySelector(".map-selected-info"));
    await waitFor(() =>
      expect(selectedCard().getByText("65.00%")).toBeInTheDocument(),
    );
    expect(selectedCard().getByText("650.00 SOUL")).toBeInTheDocument();

    const metadataPoll = timeoutSpy.mock.calls.find(
      ([, delay]) => delay === TOKEN_METADATA_POLL_INTERVAL_MS,
    )?.[0];
    expect(metadataPoll).toBeTypeOf("function");
    supply = 2000;
    await act(async () => metadataPoll());
    await waitFor(() =>
      expect(selectedCard().getByText("32.50%")).toBeInTheDocument(),
    );
    expect(new URLSearchParams(window.location.search).get("node")).toBe(
      treasury,
    );

    // Compare snapshots fetch a separate graph with topHoldersLimit.
    const graphRequests = global.fetch.mock.calls.filter(([input]) => {
      const url = String(input);
      return url.includes("/graph/token/") && !url.includes("topHoldersLimit");
    });
    expect(graphRequests).toHaveLength(1);
  } finally {
    unmount();
    timeoutSpy.mockRestore();
  }
});

test.each([{ baselineBalance: 414 }, {}])(
  "top movers display the API or derived baseline balance rather than zero: %j",
  async (baseline) => {
    const defaultFetch = global.fetch;
    global.fetch = vi.fn(async (input) => {
      if (String(input).includes("/top-movers")) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => ({
            items: [{
              address: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
              ...baseline,
              latestBalance: 400,
              deltaBalance: -14,
              deltaPct: -3.3816425120772946,
            }],
          }),
        };
      }
      return defaultFetch(input);
    });
    render(<App />);
    expect(
      await screen.findByTitle("Changed from 414.00 to 400.00"),
    ).toBeInTheDocument();
  },
);

test("top movers omit invalid pseudo-addresses from wallet actions", async () => {
  const defaultFetch = global.fetch;
  global.fetch = vi.fn(async (input, ...args) => {
    if (String(input).includes("/top-movers")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          items: [
            {
              address: "token",
              baselineBalance: 8,
              latestBalance: 10,
              deltaBalance: 2,
            },
            {
              address: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
              baselineBalance: 8,
              latestBalance: 10,
              deltaBalance: 2,
            },
          ],
        }),
      };
    }

    return defaultFetch(input, ...args);
  });
  const { container } = render(<App />);

  expect(
    await screen.findByTitle("Changed from 8.00 to 10.00"),
  ).toBeInTheDocument();
  expect(screen.queryByText("token", { exact: true })).not.toBeInTheDocument();
  expect(
    container.querySelectorAll(
      '[title="Open connections view for this address"]',
    ),
  ).toHaveLength(1);
});

test("does not show a mock market quote while the live quote is loading", async () => {
  const defaultFetch = global.fetch;
  // Collect every quote request: a retry from a previous test's unmounted App can also land here.
  const pendingQuoteResolvers = [];
  global.fetch = vi.fn((input, ...args) => {
    if (String(input).includes("/prices/")) {
      return new Promise((resolve) => {
        pendingQuoteResolvers.push(resolve);
      });
    }

    return defaultFetch(input, ...args);
  });
  const { container } = render(<App />);

  await waitFor(() => expect(pendingQuoteResolvers.length).toBeGreaterThan(0));
  const marketPrice = container.querySelector(
    ".header-status-chip-market .header-status-chip-value",
  );
  expect(marketPrice).toHaveTextContent("N/A");
  expect(marketPrice).not.toHaveTextContent("0.423");

  await act(async () => {
    pendingQuoteResolvers.forEach((resolveQuote) =>
      resolveQuote({
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          data: { priceUsd: 0.5, priceChange24h: 1.25 },
        }),
      }),
    );
  });

  await waitFor(() => expect(marketPrice).toHaveTextContent("$0.5000"));
});

test("filtered transactions preset downloads a CSV", async () => {
  const user = userEvent.setup();
  const createObjectURL = vi.fn(() => "blob:test");
  const clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = vi.fn();

  try {
    render(<App />);
    await user.click(
      await screen.findByRole("button", { name: /more tools/i }),
    );
    await user.click(
      screen.getByRole("button", { name: /open export presets/i }),
    );
    await user.click(
      screen.getByRole("button", { name: /filtered transactions csv/i }),
    );

    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    const csv = await createObjectURL.mock.calls[0][0].text();
    expect(csv).toContain('"Direction","Counterparty","Address"');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  } finally {
    clickSpy.mockRestore();
    delete URL.createObjectURL;
    delete URL.revokeObjectURL;
  }
});

test("renders stable shell across key viewport classes", async () => {
  const viewportCases = [
    { name: "desktop", matchesMobile: false },
    { name: "tablet", matchesMobile: false },
    { name: "mobile-768", matchesMobile: true },
    { name: "mobile-420", matchesMobile: true },
  ];

  for (const viewportCase of viewportCases) {
    window.matchMedia = createMatchMedia(viewportCase.matchesMobile);
    global.matchMedia = window.matchMedia;

    const { container, unmount } = render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /search/i }),
      ).toBeInTheDocument();
      expect(screen.getByText(/Block Sync/i)).toBeInTheDocument();
      expect(container.querySelector(".app-root")).toBeTruthy();
    });

    unmount();
  }
});

test("keeps diagnostics details out of header sync and inside diagnostics panel", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  const headerSync = container.querySelector(".header-sync");
  expect(headerSync).toBeTruthy();
  expect(headerSync?.textContent || "").not.toMatch(/API\s+(Online|Degraded)/i);
  expect(headerSync?.textContent || "").not.toMatch(/Source:/i);
  expect(headerSync?.textContent || "").not.toMatch(/Sync lag:/i);

  expect(screen.queryByText(/^Source:/i)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /more tools/i }));
  await user.click(
    screen.getByRole("button", { name: /open diagnostics panel/i }),
  );
  expect(await screen.findByText(/^API health:/i)).toBeInTheDocument();
  expect(await screen.findByText(/^Source:/i)).toBeInTheDocument();
  expect(screen.getByText(/^Map status:/i)).toBeInTheDocument();
});

test("shows last api error details in diagnostics", async () => {
  const user = userEvent.setup();

  global.fetch.mockImplementation(async (input) => {
    const url = String(input);

    if (url.includes("/tokens/") && url.includes("/metadata")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          name: "Phantasma Energy",
          decimals: 0,
          maxSupplyNormalized: 1000,
          currentSupplyNormalized: 1000,
        }),
      };
    }

    if (url.endsWith("/tokens")) {
      return {
        ok: false,
        status: 503,
        headers: { get: () => null },
        json: async () => ({
          requestId: "req-tokens-down-1",
          error: {
            code: "TOKENS_UNAVAILABLE",
            message: "Token index temporarily unavailable",
          },
        }),
      };
    }

    if (url.includes("/graph/token/")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          totalSupply: 1000,
          nodes: [
            {
              address: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
              label: "Treasury",
              balance: 650,
            },
            {
              address: "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz",
              label: "Whale",
              balance: 350,
            },
          ],
          edges: [
            {
              fromAddress: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
              toAddress: "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz",
              amount: 25,
              txHash: "0xabc123",
            },
          ],
        }),
      };
    }

    if (url.includes("/sync-status")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          chainHeadBlockHeight: 200,
          items: [
            {
              tokenSymbol: "__chain__",
              lastBlockHeight: 100,
              updatedAt: "2026-04-08T12:00:00.000Z",
            },
          ],
        }),
      };
    }

    if (url.includes("coingecko")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          phantasma: {
            usd: 0.5,
            usd_24h_change: 1.25,
          },
        }),
      };
    }

    if (url.includes("/saturn/trades")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          data: { source: "onchain", items: [] },
        }),
      };
    }

    throw new Error(`Unhandled fetch in test: ${url}`);
  });

  render(<App />);

  await user.click(screen.getByRole("button", { name: /more tools/i }));
  await user.click(
    screen.getByRole("button", { name: /open diagnostics panel/i }),
  );

  expect(
    await screen.findByText(
      /^Last API error code: TOKENS_UNAVAILABLE$/i,
      {},
      { timeout: 5000 },
    ),
  ).toBeInTheDocument();
  expect(
    await screen.findByText(
      /^Last API requestId: req-tokens-down-1$/i,
      {},
      { timeout: 5000 },
    ),
  ).toBeInTheDocument();
});

test("closes shell popouts and trace tool on outside click", async () => {
  const user = userEvent.setup();
  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: /open saved views/i }));
  expect(
    screen.getByRole("dialog", { name: /saved views/i }),
  ).toBeInTheDocument();
  await user.pointer({ target: document.body, keys: "[MouseLeft]" });
  await waitFor(() => {
    expect(
      screen.queryByRole("dialog", { name: /saved views/i }),
    ).not.toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: /more tools/i }));
  await user.click(
    screen.getByRole("button", { name: /open export presets/i }),
  );
  expect(
    screen.getByRole("dialog", { name: /export presets/i }),
  ).toBeInTheDocument();
  await user.pointer({ target: document.body, keys: "[MouseLeft]" });
  await waitFor(() => {
    expect(
      screen.queryByRole("dialog", { name: /export presets/i }),
    ).not.toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: /more tools/i }));
  await user.click(
    screen.getByRole("button", { name: /open diagnostics panel/i }),
  );
  expect(
    screen.getByRole("dialog", { name: /data diagnostics/i }),
  ).toBeInTheDocument();
  await user.pointer({ target: document.body, keys: "[MouseLeft]" });
  await waitFor(() => {
    expect(
      screen.queryByRole("dialog", { name: /data diagnostics/i }),
    ).not.toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: /trace path/i }));
  expect(screen.getByText(/From wallet/i)).toBeInTheDocument();
  await user.pointer({ target: document.body, keys: "[MouseLeft]" });
  await waitFor(() => {
    expect(screen.queryByText(/From wallet/i)).not.toBeInTheDocument();
  });
});

test("trace path search filters wallets by address", async () => {
  const user = userEvent.setup();

  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: /trace path/i }));
  await user.type(
    screen.getByRole("textbox", { name: /search source wallet/i }),
    "Rmj6CiDy",
  );

  const sourceSelect = screen.getByLabelText(/select source wallet/i);

  expect(
    within(sourceSelect).getByRole("option", { name: /Treasury/i }),
  ).toBeInTheDocument();
  expect(
    within(sourceSelect).queryByRole("option", { name: /Whale/i }),
  ).not.toBeInTheDocument();
});

test("trace path search requests directed paths and lists each hop's transfers", async () => {
  const fromAddress = "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF";
  const toAddress = "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz";
  const midAddress = "P2KMidWa11etXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX";
  const txHash = "1234567890ABCDEF1234567890ABCDEF";
  const defaultFetch = global.fetch.getMockImplementation();
  global.fetch.mockImplementation(async (input) => {
    if (!String(input).includes("/trace/paths")) {
      return defaultFetch(input);
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({
        fromAddress,
        toAddress,
        maxHops: 8,
        limit: 100,
        totalPaths: 1,
        truncated: false,
        items: [
          {
            nodePath: [fromAddress, midAddress, toAddress],
            hopCount: 2,
            totalVolume: 30,
            bottleneckVolume: 10,
            hops: [
              {
                fromAddress,
                toAddress: midAddress,
                totalVolume: 20,
                transactionCount: 2,
                transactionCountCapped: false,
                transactions: [
                  {
                    txHash,
                    eventIndex: 0,
                    amount: 12,
                    timestamp: "2026-04-08T12:00:00.000Z",
                    blockHeight: 90,
                  },
                ],
              },
              {
                fromAddress: midAddress,
                toAddress,
                totalVolume: 10,
                transactionCount: 50000,
                transactionCountCapped: true,
                transactions: [],
              },
            ],
          },
        ],
      }),
    };
  });
  const user = userEvent.setup();

  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: /trace path/i }));
  expect(
    screen.queryByRole("combobox", { name: /stop mode/i }),
  ).not.toBeInTheDocument();
  await user.selectOptions(
    screen.getByLabelText(/select source wallet/i),
    fromAddress,
  );
  await user.selectOptions(
    screen.getByLabelText(/select destination wallet/i),
    toAddress,
  );

  const hopList = await screen.findByRole("list", { name: /path 1 hops/i });
  const traceUrls = global.fetch.mock.calls
    .map(([input]) => String(input))
    .filter((url) => url.includes("/trace/paths"));
  expect(traceUrls).toHaveLength(1);
  const traceParams = new URL(traceUrls[0]).searchParams;
  expect(traceParams.get("from")).toBe(fromAddress);
  expect(traceParams.get("to")).toBe(toAddress);
  expect(traceParams.get("maxHops")).toBe("8");
  expect(traceParams.get("limit")).toBe("100");
  expect(traceParams.has("stopAtTerminals")).toBe(false);

  const tokenSymbol = traceParams.get("token");
  expect(
    screen.getByText(
      /Found 1 path\(s\) where funds moved from the source wallet to the destination wallet\. Shortest path is 2 hop\(s\)\./,
    ),
  ).toBeInTheDocument();
  expect(
    within(hopList).getByText(`20.00 ${tokenSymbol} sent · 2 transfers`),
  ).toBeInTheDocument();
  expect(
    within(hopList).getByText(`≥10.00 ${tokenSymbol} sent · 50,000+ transfers`),
  ).toBeInTheDocument();

  await user.click(within(hopList).getByText("Latest 1 transfer"));
  const txLink = within(hopList).getByRole("link", { name: /12345678…ABCDEF/ });
  expect(txLink.getAttribute("href")).toMatch(new RegExp(`${txHash}$`));
  expect(txLink).toHaveAttribute("target", "_blank");
  expect(window.location.search).not.toContain("tstop");
});

test("trace status reports truncated and missing directed paths", () => {
  expect(
    buildTraceResultStatus({
      items: [{ hopCount: 3 }, { hopCount: 2 }],
      totalPaths: 500,
      truncated: true,
    }),
  ).toBe(
    "Found 500+ path(s) where funds moved from the source wallet to the destination wallet. Shortest path is 2 hop(s). Showing the top 2, ranked by fewest hops, then largest bottleneck volume.",
  );
  expect(
    buildTraceResultStatus({ items: [], totalPaths: 0, truncated: false }),
  ).toBe(
    "No transfer path goes from the source wallet to the destination wallet within 8 hops.",
  );
});

test("compare against loads a snapshot for another token", async () => {
  const user = userEvent.setup();

  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.type(
    screen.getByPlaceholderText(/search address or holder name/i),
    "Treasury",
  );
  await user.click(screen.getByRole("button", { name: /submit search/i }));

  await user.click(screen.getByRole("button", { name: /open compare mode/i }));
  await user.selectOptions(
    screen.getByRole("combobox", { name: /compare against/i }),
    "KCAL",
  );

  const compareDialog = screen.getByRole("dialog", {
    name: /compare snapshot/i,
  });

  await waitFor(() => {
    expect(
      within(compareDialog).getByText("KCAL", { selector: "strong" }),
    ).toBeInTheDocument();
  });

  expect(within(compareDialog).getAllByText(/Wallets:\s+2/i)).toHaveLength(2);
});


test("interactive token pill in shell bar opens the token picker modal", async () => {
  const user = userEvent.setup();
  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.click(
    screen.getByRole("button", { name: /switch tracked token/i }),
  );

  expect(
    screen.getByRole("heading", { name: /select token/i }),
  ).toBeInTheDocument();
});

test("starring a wallet and saving a custom nickname persists and updates labels", async () => {
  const user = userEvent.setup();
  window.localStorage.setItem("phantasma-maps:onboarding-dismissed", "true");
  const { container } = render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  const liveInsightRegion = await screen.findByRole("region", {
    name: /live map insight/i,
  });
  await user.click(within(liveInsightRegion).getByRole("button", { name: /inspect/i }));

  const selectedCard = await screen.findByRole("button", {
    name: /star wallet to watchlist/i,
  });
  await user.click(selectedCard);

  expect(
    screen.getByRole("region", { name: /my watchlist/i }),
  ).toBeInTheDocument();

  await user.click(
    screen.getByRole("button", { name: /edit wallet nickname/i }),
  );
  const nicknameInput = screen.getByRole("textbox", {
    name: /wallet nickname/i,
  });
  await user.type(nicknameInput, "Core Vault");
  await user.click(screen.getByRole("button", { name: /^save$/i }));

  expect(
    within(container.querySelector(".map-selected-info")).getByText("Core Vault"),
  ).toBeInTheDocument();
  expect(
    window.localStorage.getItem("phantasma-maps:wallet-aliases"),
  ).toContain("Core Vault");
  expect(
    window.localStorage.getItem("phantasma-maps:watchlist"),
  ).toContain("P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF");
});

test("top movers proportional sparkline bars scale relative to the largest mover delta", async () => {
  const defaultFetch = global.fetch;
  global.fetch = vi.fn(async (input) => {
    if (String(input).includes("/top-movers")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          items: [
            {
              address: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
              baselineBalance: 500,
              latestBalance: 600,
              deltaBalance: 100,
              deltaPct: 20,
            },
            {
              address: "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz",
              baselineBalance: 300,
              latestBalance: 325,
              deltaBalance: 25,
              deltaPct: 8.33,
            },
          ],
        }),
      };
    }
    return defaultFetch(input);
  });

  const { container } = render(<App />);

  await screen.findByTitle("Changed from 500.00 to 600.00");
  const bars = container.querySelectorAll(".sparkline-bar");
  expect(bars).toHaveLength(2);
  expect(bars[0].style.width).toBe("100%");
  expect(bars[1].style.width).toBe("25%");
});

test("live insight bar renders concentration insight and selects top holder", async () => {
  const user = userEvent.setup();
  window.localStorage.setItem("phantasma-maps:onboarding-dismissed", "true");
  const { container } = render(<App />);

  const insightBar = await screen.findByRole("region", {
    name: /live map insight/i,
  });
  expect(insightBar).toHaveTextContent(/Top 10 SOUL wallets control/i);

  await user.click(
    within(insightBar).getByRole("button", { name: /inspect #1/i }),
  );
  expect(container.querySelector(".map-selected-info")).toBeInTheDocument();
});


test("settings theme selector and visual skin swatches switch between all 4 redesigned skins", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.click(
    screen.getByRole("button", { name: /open graph settings/i }),
  );

  const themeSelect = screen.getByRole("combobox", { name: /theme/i });
  expect(
    within(themeSelect).getByRole("option", { name: "Observatory" }),
  ).toBeInTheDocument();
  expect(
    within(themeSelect).getByRole("option", { name: "Nixie Lab" }),
  ).toBeInTheDocument();
  expect(
    within(themeSelect).getByRole("option", { name: "Synthwave HUD" }),
  ).toBeInTheDocument();
  expect(
    within(themeSelect).getByRole("option", { name: "Studio Industrial" }),
  ).toBeInTheDocument();

  const swatchesGroup = screen.getByRole("group", {
    name: /visual skin presets/i,
  });
  await user.click(
    within(swatchesGroup).getByRole("button", { name: /nixie lab/i }),
  );

  expect(container.querySelector(".app-root")).toHaveClass("theme-kcal-red");
  expect(window.localStorage.getItem("phantasma-maps:color-theme")).toBe(
    "kcal-red",
  );

  await user.click(
    within(swatchesGroup).getByRole("button", { name: /studio industrial/i }),
  );
  expect(container.querySelector(".app-root")).toHaveClass("theme-light");
  expect(window.localStorage.getItem("phantasma-maps:color-theme")).toBe(
    "light",
  );
});

test("renders safe Saturn swap deep link under token header only for confirmed Saturn tokens", async () => {
  const defaultFetch = global.fetch.getMockImplementation();

  global.fetch.mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith("/tokens")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          items: ["SOUL", "KCAL"],
          saturnTokens: ["SOUL", "KCAL"],
        }),
      };
    }
    return defaultFetch(input);
  });

  const firstRender = render(<App />);
  const swapLink = await screen.findByRole("link", {
    name: /swap soul on saturn operations/i,
  });
  expect(swapLink).toHaveAttribute(
    "href",
    "https://ops.saturnx.cc/trade?from=SOUL&to=KCAL",
  );
  expect(swapLink).toHaveAttribute("target", "_blank");
  expect(swapLink).toHaveAttribute("rel", "noopener noreferrer");
  firstRender.unmount();

  global.fetch.mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith("/tokens")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          items: ["SOUL", "KCAL"],
          saturnTokens: ["KCAL"],
        }),
      };
    }
    return defaultFetch(input);
  });

  render(<App />);
  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });
  expect(
    screen.queryByRole("link", { name: /swap soul on saturn operations/i }),
  ).not.toBeInTheDocument();
});

test("mobile revamp keeps search collapsed behind toggle and opens insights as a drawer", async () => {
  const user = userEvent.setup();
  window.matchMedia = createMatchMedia(true);
  global.matchMedia = window.matchMedia;

  const { container } = render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Block Sync/i)).toBeInTheDocument();
  });

  // Search input is collapsed on mobile until tapped open
  expect(
    container.querySelector("#header-search-input"),
  ).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: /^search$/i }));
  expect(
    container.querySelector("#header-search-input"),
  ).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: /close search/i }));
  expect(
    container.querySelector("#header-search-input"),
  ).not.toBeInTheDocument();

  // StatsPanel starts collapsed on mobile and opens via floating dock button
  expect(screen.queryByText(/Token intelligence/i)).not.toBeInTheDocument();
  const dockButton = screen.getByRole("button", {
    name: /open insights drawer/i,
  });
  await user.click(dockButton);

  expect(await screen.findByText(/Token intelligence/i)).toBeInTheDocument();
  expect(
    container.querySelector(".mobile-stats-scrim"),
  ).toBeInTheDocument();

  await user.click(
    screen.getByRole("button", { name: /collapse stats panel/i }),
  );
  expect(screen.queryByText(/Token intelligence/i)).not.toBeInTheDocument();
  expect(
    container.querySelector(".mobile-stats-scrim"),
  ).not.toBeInTheDocument();
});

test("displays recent Saturn DEX trades banner at the top and allows dismissing it", async () => {
  const user = userEvent.setup();
  const defaultFetch = global.fetch.getMockImplementation();

  global.fetch.mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes("/saturn/trades")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          data: {
            source: "onchain",
            items: [
              {
                id: "trade-1",
                txHash: "0xTRADE123",
                timestamp: new Date(Date.now() - 180_000).toISOString(),
                trader: "P2K78Cj6nAGMsB1QV8qxruZWhspoyRP3XWKdcSppDKGTg5d",
                tokenIn: "KCAL",
                amountIn: 2500,
                tokenOut: "TAZ",
                amountOut: 11.2,
                valueUsd: null,
                kind: "swap",
              },
            ],
          },
        }),
      };
    }
    return defaultFetch(input);
  });

  render(<App />);

  const banner = await screen.findByRole("region", {
    name: /recent saturn dex trades/i,
  });
  expect(banner).toHaveTextContent("SATURN DEX");
  expect(banner).toHaveTextContent("2.50K");
  expect(banner).toHaveTextContent("KCAL");
  expect(banner).toHaveTextContent("TAZ");

  await user.click(
    screen.getByRole("button", { name: /hide saturn trades banner/i }),
  );
  expect(
    screen.queryByRole("region", { name: /recent saturn dex trades/i }),
  ).not.toBeInTheDocument();
});

test("opens More tools overflow menu, dismisses on Escape, and closes when selecting Exports", async () => {
  const user = userEvent.setup();
  render(<App />);

  const moreButton = await screen.findByRole("button", { name: /more tools/i });
  expect(moreButton).toHaveAttribute("aria-expanded", "false");

  await user.click(moreButton);
  expect(moreButton).toHaveAttribute("aria-expanded", "true");
  const moreMenu = screen.getByRole("group", { name: /more map tools/i });
  expect(moreMenu).toBeInTheDocument();
  expect(moreMenu.closest(".app-shell-bar")).toBeNull();
  expect(
    screen.getByRole("button", { name: /open export presets/i }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /open diagnostics panel/i }),
  ).toBeInTheDocument();

  await user.keyboard("{Escape}");
  await waitFor(() => {
    expect(
      screen.queryByRole("group", { name: /more map tools/i }),
    ).not.toBeInTheDocument();
  });
  expect(moreButton).toHaveAttribute("aria-expanded", "false");

  await user.click(moreButton);
  await user.click(
    screen.getByRole("button", { name: /open export presets/i }),
  );
  expect(
    screen.queryByRole("group", { name: /more map tools/i }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("dialog", { name: /export presets/i }),
  ).toBeInTheDocument();
});

test("mobile wallet selection shows non-blocking quick bar instead of full-screen scrim until Details is opened", async () => {
  const user = userEvent.setup();
  window.matchMedia = createMatchMedia(true);
  global.matchMedia = window.matchMedia;

  const { container } = render(<App />);

  const insightBar = await screen.findByRole("region", {
    name: /live map insight/i,
  });
  await user.click(
    within(insightBar).getByRole("button", { name: /inspect #1/i }),
  );

  // Non-blocking quick dock appears without a scrim or full bottom sheet
  const quickDock = await screen.findByRole("region", {
    name: /selected wallet quick bar/i,
  });
  expect(quickDock).toBeInTheDocument();
  expect(container.querySelector(".map-sheet-scrim")).not.toBeInTheDocument();
  expect(container.querySelector(".map-selected-info")).not.toBeInTheDocument();

  // Clicking Details expands the full selected card & scrim
  await user.click(within(quickDock).getByRole("button", { name: /^details$/i }));
  expect(container.querySelector(".map-sheet-scrim")).toBeInTheDocument();
  expect(container.querySelector(".map-selected-info")).toBeInTheDocument();

  // Closing the expanded Details card returns to the non-blocking treemap + quick dock
  await user.click(
    within(container.querySelector(".map-selected-info")).getByRole("button", {
      name: /close/i,
    }),
  );
  expect(container.querySelector(".map-sheet-scrim")).not.toBeInTheDocument();
  expect(
    screen.getByRole("region", { name: /selected wallet quick bar/i }),
  ).toBeInTheDocument();

  // Clearing selection dismisses the quick bar completely
  await user.click(
    screen.getByRole("button", { name: /clear selected wallet/i }),
  );
  expect(
    screen.queryByRole("region", { name: /selected wallet quick bar/i }),
  ).not.toBeInTheDocument();
});

test("4-lens overlay switcher updates StatsPanel legend, URL ?lens=, spotlight filter, and Saved Views", async () => {
  const user = userEvent.setup();
  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  const lensBar = screen.getByRole("group", { name: /map color lens/i });
  expect(within(lensBar).getByRole("button", { name: /^tier$/i })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(new URLSearchParams(window.location.search).has("lens")).toBe(false);

  // Switch to Behavioral Role lens via canvas pill bar
  await user.click(within(lensBar).getByRole("button", { name: /^roles$/i }));
  expect(
    within(lensBar).getByRole("button", { name: /^roles$/i }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(new URLSearchParams(window.location.search).get("lens")).toBe("roles");
  expect(screen.getByText(/Behavioral roles/i)).toBeInTheDocument();
  expect(screen.getByText(/Exchanges & Treasury/i)).toBeInTheDocument();

  // Switch to Flow lens and verify inline 24h | 7d | 30d horizon toggle
  await user.click(within(lensBar).getByRole("button", { name: /^flow$/i }));
  expect(new URLSearchParams(window.location.search).get("lens")).toBe("flow");
  const flowHorizonGroup = screen.getByRole("group", { name: /flow horizon/i });
  await user.click(
    within(flowHorizonGroup).getByRole("button", { name: /^24h$/i }),
  );
  expect(
    within(flowHorizonGroup).getByRole("button", { name: /^24h$/i }),
  ).toHaveAttribute("aria-pressed", "true");

  // Spotlight filter keeps all visible wallets intact in the map count
  const initialCountLabel = screen.getByLabelText(/wallets and .* links visible/i).textContent;
  const inflowFilterBtn = screen
    .getAllByRole("button", {
      name: /wallets? in (accumulating|net inflow|balanced|net outflow|dormant)/i,
    })
    .find((btn) => !btn.disabled);
  expect(inflowFilterBtn).toBeTruthy();
  await user.click(inflowFilterBtn);
  expect(inflowFilterBtn).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /flow:/i })).toBeInTheDocument();
  expect(screen.getByLabelText(/wallets and .* links visible/i).textContent).toBe(
    initialCountLabel,
  );

  // Save view while in Flow lens, switch back to Tier, then restore via Saved Views
  await user.click(screen.getByRole("button", { name: /open saved views/i }));
  await user.type(screen.getByPlaceholderText(/name this view/i), "Flow Check");
  await user.click(screen.getByRole("button", { name: /^save$/i }));

  await user.click(within(lensBar).getByRole("button", { name: /^tier$/i }));
  expect(new URLSearchParams(window.location.search).has("lens")).toBe(false);

  await user.click(screen.getByRole("button", { name: /open saved views/i }));
  await user.click(screen.getByRole("button", { name: /^flow check$/i }));
  await waitFor(() => {
    expect(new URLSearchParams(window.location.search).get("lens")).toBe("flow");
  });
  expect(
    within(lensBar).getByRole("button", { name: /^flow$/i }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("trace path view pauses lens switching on both canvas and legend tabs", async () => {
  const fromAddress = "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF";
  const toAddress = "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz";
  const defaultFetch = global.fetch.getMockImplementation();
  global.fetch.mockImplementation(async (input) => {
    if (!String(input).includes("/trace/paths")) {
      return defaultFetch(input);
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({
        fromAddress,
        toAddress,
        maxHops: 5,
        limit: 20,
        totalPaths: 1,
        truncated: false,
        items: [
          {
            nodePath: [fromAddress, toAddress],
            hopCount: 1,
            totalVolume: 25,
            bottleneckVolume: 25,
            hops: [
              {
                fromAddress,
                toAddress,
                totalVolume: 25,
                transactionCount: 1,
                transactions: [],
              },
            ],
          },
        ],
      }),
    };
  });

  const user = userEvent.setup();
  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: /trace path/i }));
  await user.selectOptions(
    screen.getByLabelText(/select source wallet/i),
    fromAddress,
  );
  await user.selectOptions(
    screen.getByLabelText(/select destination wallet/i),
    toAddress,
  );

  await screen.findByRole("list", { name: /path 1 hops/i });
  const lensBar = screen.getByRole("group", { name: /map color lens/i });
  within(lensBar)
    .getAllByRole("button")
    .forEach((btn) => expect(btn).toBeDisabled());
  const legendTabs = screen.getByRole("group", { name: /legend color lens/i });
  within(legendTabs)
    .getAllByRole("button")
    .forEach((btn) => expect(btn).toBeDisabled());
});

test("desktop stats panel collapse/expand works normally and exits focus mode on expand", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  // Collapse and expand normally
  await user.click(screen.getByRole("button", { name: /collapse stats panel/i }));
  expect(container.querySelector(".stats-panel")).toHaveClass("is-collapsed");
  expect(screen.queryByText(/Token intelligence/i)).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: /expand stats panel/i }));
  expect(container.querySelector(".stats-panel")).not.toHaveClass("is-collapsed");
  expect(screen.getByText(/Token intelligence/i)).toBeInTheDocument();

  // Enable Focus Mode via Command Palette -> Stats panel collapses, and Expand exits Focus Mode
  await user.click(screen.getByRole("button", { name: /open command palette/i }));
  await user.click(screen.getByRole("button", { name: /enable focus mode/i }));
  expect(container.querySelector(".app-root")).toHaveClass("is-focus-mode");
  expect(container.querySelector(".stats-panel")).toHaveClass("is-collapsed");

  await user.click(screen.getByRole("button", { name: /expand stats panel/i }));
  expect(container.querySelector(".app-root")).not.toHaveClass("is-focus-mode");
  expect(container.querySelector(".stats-panel")).not.toHaveClass("is-collapsed");
  expect(screen.getByText(/Token intelligence/i)).toBeInTheDocument();
});

test("mobile settings popout opens below gear trigger and closes via close button", async () => {
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;
  const user = userEvent.setup();

  window.matchMedia = createMatchMedia(true);
  global.matchMedia = window.matchMedia;
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: 390,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 844,
  });

  try {
    const { container } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Block Sync/i)).toBeInTheDocument();
    });

    const trigger = screen.getByRole("button", { name: /open graph settings/i });
    vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue({
      top: 10,
      bottom: 52,
      left: 338,
      right: 378,
      width: 40,
      height: 42,
      x: 338,
      y: 10,
      toJSON: () => ({}),
    });

    await user.click(trigger);

    const popout = container.querySelector(".header-settings-popout");
    expect(popout).toBeInTheDocument();
    expect(Number.parseFloat(popout.style.top)).toBeGreaterThanOrEqual(52);

    const closeBtn = screen.getByRole("button", {
      name: /close graph settings/i,
    });
    await user.click(closeBtn);
    expect(container.querySelector(".header-settings-popout")).not.toBeInTheDocument();
  } finally {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: originalInnerWidth,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: originalInnerHeight,
    });
  }
});

test("wallet address search requests depth=1 subgraph in parallel with /connections/address/", async () => {
  const targetAddress = "P2K3pjd8RokaqxrDrYzE5Ff4p14rkmGjFadpULuJjDVBWkA";
  const counterpartyAddress = "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF";
  const requestedUrls = [];
  const defaultFetch = global.fetch.getMockImplementation();

  global.fetch = vi.fn(async (input, init) => {
    const url = String(input);
    requestedUrls.push(url);

    if (url.includes(`/graph/address/${targetAddress}`)) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          totalSupply: 1000,
          nodes: [
            { address: targetAddress, label: "Hub", balance: 800 },
            { address: counterpartyAddress, label: "Treasury", balance: 200 },
          ],
          edges: [
            {
              fromAddress: targetAddress,
              toAddress: counterpartyAddress,
              amount: 100,
              txHash: "0xhub1",
            },
          ],
        }),
      };
    }

    if (url.includes(`/connections/address/${targetAddress}`)) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          items: [
            {
              counterparty: counterpartyAddress,
              totalVolume: 100,
              transactionCount: 2,
              sentVolume: 100,
              receivedVolume: 0,
              sentCount: 2,
              receivedCount: 0,
            },
          ],
        }),
      };
    }

    if (
      url.includes("/transactions") ||
      url.includes("/activity") ||
      url.includes("/intel")
    ) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ items: [], total: 0 }),
      };
    }

    return defaultFetch(input, init);
  });

  const user = userEvent.setup();
  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  const searchInput = document.getElementById("header-search-input");
  await user.clear(searchInput);
  await user.type(searchInput, targetAddress);
  await user.click(screen.getByRole("button", { name: /submit search/i }));

  expect(
    await screen.findByRole("button", { name: /clear connections/i }),
  ).toBeInTheDocument();

  const addressGraphRequest = requestedUrls.find((url) =>
    url.includes(`/graph/address/${targetAddress}`),
  );
  expect(addressGraphRequest).toBeDefined();
  expect(addressGraphRequest).toContain("depth=1");
  expect(addressGraphRequest).not.toContain("depth=2");
  expect(
    requestedUrls.some((url) =>
      url.includes(`/connections/address/${targetAddress}`),
    ),
  ).toBe(true);
});

test("switching language updates document lang, URL ?lang=, localStorage, and UI copy", async () => {
  const user = userEvent.setup();
  render(<App />);

  await waitFor(() => {
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: /open graph settings/i }));
  const languageSelect = await screen.findByLabelText(/language/i);
  await user.selectOptions(languageSelect, "es");

  await waitFor(() => {
    expect(document.documentElement.lang).toBe("es");
    expect(window.location.search).toContain("lang=es");
    expect(window.localStorage.getItem("phantasma-maps:locale")).toBe("es");
    expect(
      screen.getByText(/Mostrando 2 tokens rastreados/i),
    ).toBeInTheDocument();
  });

  const spanishSelect = screen.getByLabelText(/idioma/i);
  await user.selectOptions(spanishSelect, "en");

  await waitFor(() => {
    expect(document.documentElement.lang).toBe("en");
    expect(window.location.search).not.toContain("lang=");
    expect(window.localStorage.getItem("phantasma-maps:locale")).toBe("en");
    expect(screen.getByText(/Showing 2 tracked tokens/i)).toBeInTheDocument();
  });
});

test("shows localized translate prompt from X-Detected-Country header and supports dismiss or accept", async () => {
  const defaultFetch = global.fetch.getMockImplementation();
  global.fetch = vi.fn(async (input, init) => {
    const url = String(input);
    if (url.includes("/sync-status")) {
      return {
        ok: true,
        status: 200,
        headers: {
          get: (name) =>
            String(name || "").toLowerCase() === "x-detected-country"
              ? "KR"
              : null,
        },
        json: async () => ({
          chainHeadBlockHeight: 200,
          items: [
            {
              tokenSymbol: "__chain__",
              lastBlockHeight: 100,
              updatedAt: "2026-04-08T12:00:00.000Z",
            },
          ],
        }),
      };
    }
    return defaultFetch(input, init);
  });

  const user = userEvent.setup();
  const { unmount } = render(<App />);

  const acceptBtn = await screen.findByRole("button", {
    name: /한국어로 전환/,
  });
  expect(acceptBtn).toBeInTheDocument();

  await user.click(acceptBtn);

  await waitFor(() => {
    expect(document.documentElement.lang).toBe("ko");
    expect(window.localStorage.getItem("phantasma-maps:locale")).toBe("ko");
    expect(screen.queryByRole("button", { name: /한국어로 전환/ })).toBeNull();
  });

  unmount();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  document.documentElement.lang = "en";

  render(<App />);
  const keepEnglishBtn = await screen.findByRole("button", {
    name: /영어 유지/,
  });
  await user.click(keepEnglishBtn);

  await waitFor(() => {
    expect(screen.queryByRole("button", { name: /영어 유지/ })).toBeNull();
    expect(
      window.localStorage.getItem("phantasma-maps:locale-prompt-dismissed"),
    ).toBe("true");
  });
});
