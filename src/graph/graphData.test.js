import {
  applyCurrentSupplyToNodes,
  buildGraphDataFromApi,
  buildNeighborFocusedGraph,
  buildTracePathGraph,
} from "./graphData";
import {
  buildConnectionsGraphFromConnections,
  buildTopHoldersConnectionsGraph,
} from "./graphBuilders";
import { fmtTokenAmount, fmtUsdAmount, formatCompactNumber, formatCompactPercent } from "../lib/format";

test("holder enrichment counts normalized bidirectional connections once", () => {
  const graph = buildTopHoldersConnectionsGraph({
    topHolders: [
      { address: "PA", netBalance: "600000000" },
      { address: "PB", netBalance: "400000000" },
    ],
    connectionsByAddress: [
      { address: "PA", items: [{ counterparty: "PB", totalVolume: 1.25, transactionCount: 2 }] },
      { address: "PB", items: [{ counterparty: "PA", totalVolume: 1.25, transactionCount: 2 }] },
    ],
    currentSupply: 10,
    decimals: 8,
  });
  expect(graph.links).toHaveLength(1);
  expect(graph.links[0]).toMatchObject({
    transactionVolume: 1.25,
    bidirectional: true,
  });
  expect(graph.nodes.map(({ value, transactionCount }) => [value, transactionCount]))
    .toEqual([[6, 2], [4, 2]]);
});

test("holder enrichment never substitutes transfer volume for wallet balance", () => {
  const graph = buildTopHoldersConnectionsGraph({
    topHolders: [{ address: "PA", netBalance: "600000000" }],
    connectionsByAddress: [{
      address: "PA",
      items: [
        { counterparty: "PB", totalVolume: 1000, transactionCount: 2 },
        { counterparty: "PC", totalVolume: 10, transactionCount: 1 },
      ],
    }],
    fallbackGraph: { nodes: [{ id: "PB", value: 2 }] },
    currentSupply: 10,
    decimals: 8,
  });
  expect(graph.nodes.map(({ id, value }) => [id, value]))
    .toEqual([["PA", 6], ["PB", 2], ["PC", 0]]);
  expect(graph.totalValue).toBe(8);
});

test("normalizes API balances and combines parallel directed edges", () => {
  const graph = buildGraphDataFromApi(
    {
      totalSupply: 100000,
      nodes: [
        { address: "PA", balance: 60000 },
        { address: "PB", balance: 40000 },
      ],
      edges: [
        { fromAddress: "PA", toAddress: "PB", amount: 1000, txHash: "tx-1" },
        { fromAddress: "PA", toAddress: "PB", amount: 2000, txHash: "tx-2" },
      ],
    },
    3,
  );

  expect(graph.nodes.map(({ value, pct }) => [value, pct])).toEqual([
    [60, "60.00"],
    [40, "40.00"],
  ]);
  expect(graph.links).toEqual([
    {
      source: "PA",
      target: "PB",
      transactionVolume: 3,
      sentTransactions: 2,
      receivedTransactions: 2,
      transactionHash: "tx-1",
    },
  ]);
});

test("prefers API-normalized amounts when token decimals are unknown", () => {
  const graph = buildGraphDataFromApi(
    {
      nodes: [
        {
          address: "PA",
          balance: "123456789012500000",
          balanceNormalized: "1234567890.125",
        },
        { address: "PB", balance: "250000000", balanceNormalized: "2.5" },
        { address: "PC", balance: "500", balanceNormalized: null },
      ],
      edges: [
        {
          fromAddress: "PA",
          toAddress: "PB",
          amount: "150000000",
          amountNormalized: "1.5",
        },
        { fromAddress: "PB", toAddress: "PC", amount: "700" },
      ],
    },
    0,
  );

  expect(graph.nodes.map(({ id, value }) => [id, value])).toEqual([
    ["PA", 1234567890.125],
    ["PB", 2.5],
    ["PC", 500],
  ]);
  expect(
    graph.links.map(({ source, transactionVolume }) => [
      source,
      transactionVolume,
    ]),
  ).toEqual([
    ["PA", 1.5],
    ["PB", 700],
  ]);
});

test("focuses a graph on root connections and emphasizes the root", () => {
  const graph = {
    nodes: [
      { id: "root", value: 20 },
      { id: "near", value: 10 },
      { id: "unrelated", value: 80 },
    ],
    links: [
      { source: "root", target: "near" },
      { source: "near", target: "unrelated" },
    ],
  };

  const focused = buildNeighborFocusedGraph(graph, "root");

  expect(focused.nodes.map((node) => node.id)).toEqual(["root", "near"]);
  expect(focused.nodes[0]).toMatchObject({
    isSearchRoot: true,
    visualValue: 20,
  });
  expect(focused.links).toEqual([{ source: "root", target: "near" }]);
  expect(buildNeighborFocusedGraph(graph, "missing")).toBeNull();
});

test("constructs trace graph nodes and directed links from path results", () => {
  const graph = buildTracePathGraph(
    [{ nodePath: ["PA", "PB", "PC"], hopCount: 2, totalVolume: 20 }],
    new Map([["PB", { id: "PB", label: "Known", value: 4 }]]),
  );

  expect(graph.nodes).toHaveLength(3);
  expect(graph.nodes[1]).toMatchObject({
    id: "PB",
    label: "Known",
    tracePathIndex: 1,
    tracePathLane: 0,
  });
  expect(graph.links.map(({ source, target, transactionVolume }) => [
    source,
    target,
    transactionVolume,
  ])).toEqual([
    ["PA", "PB", 10],
    ["PB", "PC", 10],
  ]);
  expect(buildTracePathGraph([], new Map())).toBeNull();
});

test("trace graph links use each hop's directed volume without double-counting shared hops", () => {
  const hop = (fromAddress, toAddress, totalVolume, transactionCount) => ({
    fromAddress,
    toAddress,
    totalVolume,
    transactionCount,
  });
  const graph = buildTracePathGraph(
    [
      {
        nodePath: ["PA", "PB", "PD"],
        hopCount: 2,
        totalVolume: 107,
        hops: [hop("PA", "PB", 100, 4), hop("PB", "PD", 7, 1)],
      },
      {
        nodePath: ["PA", "PB", "PC", "PD"],
        hopCount: 3,
        totalVolume: 111,
        hops: [hop("PA", "PB", 100, 4), hop("PB", "PC", 6, 2), hop("PC", "PD", 5, 1)],
      },
    ],
    new Map(),
  );

  expect(graph.links.map(({ source, target, transactionVolume, transactionCount }) => [
    source,
    target,
    transactionVolume,
    transactionCount,
  ])).toEqual([
    ["PA", "PB", 100, 4],
    ["PB", "PD", 7, 1],
    ["PB", "PC", 6, 2],
    ["PC", "PD", 5, 1],
  ]);
});

test("recalculates holder shares when current supply is available", () => {
  const nodes = [{ id: "PA", value: 5, pct: "50.00", type: "dominant" }];

  expect(applyCurrentSupplyToNodes(nodes, 100)[0]).toMatchObject({
    pct: "5.00",
    type: "major",
  });
  expect(applyCurrentSupplyToNodes(nodes, 0)).toBe(nodes);
});

test("preserves behavioral label metadata across graph mappers and builders", () => {
  const graph = buildGraphDataFromApi({
    totalSupply: "1000",
    nodes: [
      {
        address: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
        balanceNormalized: "500",
        label: "Whale Accumulator",
        labelType: "whale_accumulator",
        labelSource: "heuristic_rubric_v2",
        labelConfidence: 0.91,
      },
    ],
    edges: [],
  });

  expect(graph.nodes[0]).toMatchObject({
    systemLabel: "Whale Accumulator",
    label: "Whale Accumulator",
    labelType: "whale_accumulator",
    labelSource: "heuristic_rubric_v2",
    labelConfidence: 0.91,
  });

  const connGraph = buildTopHoldersConnectionsGraph({
    topHolders: [
      {
        address: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
        netBalance: "500",
      },
    ],
    connectionsByAddress: [],
    fallbackGraph: graph,
    currentSupply: 1000,
    decimals: 0,
  });

  expect(connGraph.nodes[0]).toMatchObject({
    systemLabel: "Whale Accumulator",
    labelType: "whale_accumulator",
    labelSource: "heuristic_rubric_v2",
    labelConfidence: 0.91,
  });
});

test("preserves aggregated transaction counts and formats huge supplies compactly", () => {
  const graph = buildGraphDataFromApi({
    totalSupply: "1000",
    nodes: [
      { address: "PA", balanceNormalized: "600" },
      { address: "PB", balanceNormalized: "400" },
    ],
    edges: [
      {
        fromAddress: "PA",
        toAddress: "PB",
        amountNormalized: "250",
        metadata: { aggregated: true, transactionCount: 42 },
      },
    ],
  });

  expect(graph.links[0]).toMatchObject({
    transactionVolume: 250,
    sentTransactions: 42,
    receivedTransactions: 42,
  });
  expect(graph.nodes[0].sentTransactions).toBe(42);
  expect(graph.nodes[1].receivedTransactions).toBe(42);

  expect(formatCompactNumber(1_500_000_000)).toBe("1.50B");
  expect(formatCompactNumber(2_500_000_000_000)).toBe("2.50T");
  expect(formatCompactNumber(3_250_000_000_000_000)).toBe("3.25Q");
  expect(fmtTokenAmount(4.2e26)).toBe("4.20e26");
  expect(fmtUsdAmount(4.2e26)).toBe("$4.20e26");

  expect(formatCompactPercent(null)).toBe("N/A");
  expect(formatCompactPercent(undefined)).toBe("N/A");
  expect(formatCompactPercent(0.004)).toBe("<0.01%");
  expect(formatCompactPercent(-0.004)).toBe("-<0.01%");
  expect(formatCompactPercent(-3.118)).toBe("-3.12%");
  expect(formatCompactPercent(1250.4)).toBe("+1,250%");
  expect(formatCompactPercent(314280.02)).toBe("+314.28K%");
});

test("buildConnectionsGraphFromConnections emits real transfer directions instead of forcing root->counterparty", () => {
  const rootAddr = "P2K5Ken3qn2jNVrhFHmjAEWGwX8deegJBAy8Kqo5Vsqtenz";
  const senderAddr = "P2KDuMWNtP1LRwZee6nWu3gKypnAf8mSTBS5yzwAeLUiUyg";
  const receiverAddr = "P2K3pjd8RokaqxrDrYzE5Ff4p14rkmGjFadpULuJjDVBWkA";
  const twoWayAddr = "P2KJ22CPRHp6TwMvWTEnE4LczthuBdZUZFqbR5KGyhF9pC3";

  const fallbackGraph = {
    nodes: [
      { id: rootAddr, value: 1000 },
      { id: senderAddr, value: 500 },
      { id: receiverAddr, value: 200 },
      { id: twoWayAddr, value: 300 },
    ],
  };

  const graph = buildConnectionsGraphFromConnections(
    [
      {
        counterparty: senderAddr,
        totalVolume: 501000,
        transactionCount: 2,
        sentVolume: 0,
        receivedVolume: 501000,
        sentCount: 0,
        receivedCount: 2,
      },
      {
        counterparty: receiverAddr,
        totalVolume: 1641000,
        transactionCount: 4,
        sentVolume: 1641000,
        receivedVolume: 0,
        sentCount: 4,
        receivedCount: 0,
      },
      {
        counterparty: twoWayAddr,
        totalVolume: 300,
        transactionCount: 3,
        sentVolume: 100,
        receivedVolume: 200,
        sentCount: 1,
        receivedCount: 2,
      },
    ],
    rootAddr,
    fallbackGraph,
    10000,
    0,
  );

  expect(graph.links).toEqual([
    {
      source: senderAddr,
      target: rootAddr,
      transactionVolume: 501000,
      sentTransactions: 0,
      receivedTransactions: 2,
    },
    {
      source: rootAddr,
      target: receiverAddr,
      transactionVolume: 1641000,
      sentTransactions: 4,
      receivedTransactions: 0,
    },
    {
      source: rootAddr,
      target: twoWayAddr,
      transactionVolume: 100,
      sentTransactions: 1,
      receivedTransactions: 0,
    },
    {
      source: twoWayAddr,
      target: rootAddr,
      transactionVolume: 200,
      sentTransactions: 0,
      receivedTransactions: 2,
    },
  ]);

  const rootNode = graph.nodes.find((n) => n.id === rootAddr);
  expect(rootNode.sentTransactions).toBe(5);
  expect(rootNode.receivedTransactions).toBe(4);

  const legacyGraph = buildConnectionsGraphFromConnections(
    [{ counterparty: senderAddr, totalVolume: 500, transactionCount: 2 }],
    rootAddr,
    fallbackGraph,
    10000,
    0,
  );
  expect(legacyGraph.links[0]).toMatchObject({
    source: rootAddr,
    target: senderAddr,
    bidirectional: true,
    transactionVolume: 500,
  });

  const topGraph = buildTopHoldersConnectionsGraph({
    topHolders: [{ address: rootAddr, netBalance: "1000" }],
    connectionsByAddress: [
      {
        address: rootAddr,
        items: [
          {
            counterparty: senderAddr,
            totalVolume: 501000,
            transactionCount: 2,
            sentVolume: 0,
            receivedVolume: 501000,
            sentCount: 0,
            receivedCount: 2,
          },
        ],
      },
    ],
    fallbackGraph,
    currentSupply: 10000,
    decimals: 0,
  });

  expect(topGraph.links).toEqual([
    {
      source: senderAddr,
      target: rootAddr,
      transactionVolume: 501000,
      sentTransactions: 0,
      receivedTransactions: 2,
      transactionHash: "",
    },
  ]);
});
