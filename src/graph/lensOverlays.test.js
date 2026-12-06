import { describe, expect, test } from "vitest";
import {
  buildLensOverlay,
  classifyFlowBucket,
  classifyRoleBucket,
  detectTransferClusters,
  MAP_LENS_MODES,
  normalizeMapLensMode,
} from "./lensOverlays";
import { getLensPalette } from "../theme/holderPalettes";

describe("lensOverlays", () => {
  test("normalizeMapLensMode accepts valid modes and defaults to tier", () => {
    expect(normalizeMapLensMode("roles")).toBe("roles");
    expect(normalizeMapLensMode("FLOW")).toBe("flow");
    expect(normalizeMapLensMode(" clusters ")).toBe("clusters");
    expect(normalizeMapLensMode("unknown")).toBe("tier");
    expect(normalizeMapLensMode("")).toBe("tier");
  });

  test("4-theme palettes provide non-empty hex colors for every lens", () => {
    const themes = ["dark", "kcal-red", "ghost-blue", "light"];
    themes.forEach((theme) => {
      MAP_LENS_MODES.forEach((lens) => {
        const palette = getLensPalette(lens, theme);
        expect(Object.keys(palette).length).toBeGreaterThanOrEqual(5);
        Object.values(palette).forEach((hex) => {
          expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
        });
      });
    });
  });

  test("classifyRoleBucket maps all 14 label roles, contracts, and exchanges into 6 buckets", () => {
    expect(
      classifyRoleBucket({
        id: "P2K1111111111111111111111111111",
        label: "KuCoin Hot",
        labelType: "known_registry",
      }),
    ).toBe("exchanges");
    expect(
      classifyRoleBucket({
        id: "P2K2222222222222222222222222222",
        label: "Foundation",
        labelType: "treasury",
      }),
    ).toBe("exchanges");
    expect(
      classifyRoleBucket({
        id: "S3dContractAddress11111111111111",
        label: "Custom Pool",
      }),
    ).toBe("contracts");
    expect(
      classifyRoleBucket({
        id: "P2K3333333333333333333333333333",
        label: "Burn Sink",
        labelType: "burn",
      }),
    ).toBe("contracts");
    expect(
      classifyRoleBucket({
        id: "P2K4444444444444444444444444444",
        label: "Vault",
        labelType: "vault",
      }),
    ).toBe("contracts");
    expect(
      classifyRoleBucket({
        id: "P2K5555555555555555555555555555",
        label: "Bridge Hub",
        labelType: "hub",
      }),
    ).toBe("hubs");
    expect(
      classifyRoleBucket({
        id: "P2K6666666666666666666666666666",
        label: "Collector",
        labelType: "receiver",
      }),
    ).toBe("hubs");
    expect(
      classifyRoleBucket({
        id: "P2K7777777777777777777777777777",
        label: "Whale +",
        labelType: "whale_accumulator",
      }),
    ).toBe("accumulators");
    expect(
      classifyRoleBucket({
        id: "P2K8888888888888888888888888888",
        label: "Inflow+",
        labelType: "inbound_activity",
      }),
    ).toBe("accumulators");
    expect(
      classifyRoleBucket({
        id: "P2K9999999999999999999999999999",
        label: "Active Trader",
        labelType: "trader",
      }),
    ).toBe("distributors");
    expect(
      classifyRoleBucket({
        id: "P2KAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        label: "Distributor",
        labelType: "distributor",
      }),
    ).toBe("distributors");
    expect(
      classifyRoleBucket({
        id: "P2KBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
        label: "P2KB...BBB",
      }),
    ).toBe("standard");
  });

  test("classifyFlowBucket prioritizes top movers, then graph net flow, then role, then dormant", () => {
    const node = { id: "P2KWalletA1111111111111111111111", value: 1000 };

    // Top mover overrides outbound graph flow
    const moverWin = classifyFlowBucket(
      node,
      { inboundVolume: 10, outboundVolume: 500, inboundCount: 1, outboundCount: 5 },
      { address: node.id, deltaBalance: 5000, deltaPct: 24.5, isNewHolder: false },
      undefined,
      "24h",
    );
    expect(moverWin.bucketKey).toBe("accumulating");
    expect(moverWin.reason).toContain("24h");

    // Strong negative top mover -> distributing
    const moverLoss = classifyFlowBucket(
      node,
      null,
      { address: node.id, deltaBalance: -1200, deltaPct: -15.2 },
      undefined,
      "7d",
    );
    expect(moverLoss.bucketKey).toBe("distributing");

    // Graph net flow tiers
    expect(
      classifyFlowBucket(node, { inboundVolume: 90, outboundVolume: 10 }).bucketKey,
    ).toBe("accumulating");
    expect(
      classifyFlowBucket(node, { inboundVolume: 65, outboundVolume: 35 }).bucketKey,
    ).toBe("net_inflow");
    expect(
      classifyFlowBucket(node, { inboundVolume: 50, outboundVolume: 50 }).bucketKey,
    ).toBe("balanced");
    expect(
      classifyFlowBucket(node, { inboundVolume: 20, outboundVolume: 80 }).bucketKey,
    ).toBe("distributing");

    // Role fallback & dormant
    expect(
      classifyFlowBucket({
        id: "P2KRoleFallback111111111111111",
        label: "Whale Accumulator",
        labelType: "whale_accumulator",
      }).bucketKey,
    ).toBe("accumulating");

    expect(
      classifyFlowBucket({
        id: "P2KDormant11111111111111111111",
      }).bucketKey,
    ).toBe("dormant");
  });

  test("detectTransferClusters separates dense sub-communities bridged by a mega-hub deterministically", () => {
    const nodes = [
      { id: "HUB", label: "KuCoin", value: 1000000 },
      { id: "A1", label: "Alpha 1", value: 50000 },
      { id: "A2", label: "Alpha 2", value: 40000 },
      { id: "A3", label: "Alpha 3", value: 30000 },
      { id: "A4", label: "Alpha 4", value: 20000 },
      { id: "B1", label: "Beta 1", value: 45000 },
      { id: "B2", label: "Beta 2", value: 35000 },
      { id: "B3", label: "Beta 3", value: 25000 },
      { id: "B4", label: "Beta 4", value: 15000 },
      { id: "ISO", label: "Lonely", value: 5000 },
    ];

    const links = [
      // Dense clique A
      { source: "A1", target: "A2", transactionVolume: 10000, sentTransactions: 4 },
      { source: "A1", target: "A3", transactionVolume: 10000, sentTransactions: 4 },
      { source: "A1", target: "A4", transactionVolume: 10000, sentTransactions: 4 },
      { source: "A2", target: "A3", transactionVolume: 10000, sentTransactions: 4 },
      { source: "A2", target: "A4", transactionVolume: 10000, sentTransactions: 4 },
      { source: "A3", target: "A4", transactionVolume: 10000, sentTransactions: 4 },
      // Dense clique B
      { source: "B1", target: "B2", transactionVolume: 9000, sentTransactions: 4 },
      { source: "B1", target: "B3", transactionVolume: 9000, sentTransactions: 4 },
      { source: "B1", target: "B4", transactionVolume: 9000, sentTransactions: 4 },
      { source: "B2", target: "B3", transactionVolume: 9000, sentTransactions: 4 },
      { source: "B2", target: "B4", transactionVolume: 9000, sentTransactions: 4 },
      { source: "B3", target: "B4", transactionVolume: 9000, sentTransactions: 4 },
      // Mega-hub connects to nodes in both cliques
      { source: "HUB", target: "A1", transactionVolume: 4000, sentTransactions: 1 },
      { source: "HUB", target: "A2", transactionVolume: 4000, sentTransactions: 1 },
      { source: "HUB", target: "B1", transactionVolume: 4000, sentTransactions: 1 },
      { source: "HUB", target: "B2", transactionVolume: 4000, sentTransactions: 1 },
    ];

    const run1 = detectTransferClusters(nodes, links);
    const run2 = detectTransferClusters(nodes, links);

    expect(run1.topClusters.length).toBeGreaterThanOrEqual(2);
    expect(run1.isolatedMembers.has("ISO")).toBe(true);
    expect(run1.clusterByNodeId.get("A1")).toBe(run1.clusterByNodeId.get("A4"));
    expect(run1.clusterByNodeId.get("B1")).toBe(run1.clusterByNodeId.get("B4"));
    expect(run1.clusterByNodeId.get("A1")).not.toBe(
      run1.clusterByNodeId.get("B1"),
    );

    // Deterministic output across repeated runs
    expect(Array.from(run1.clusterByNodeId.entries())).toEqual(
      Array.from(run2.clusterByNodeId.entries()),
    );
  });

  test("buildLensOverlay returns consistent counts across all 4 lens modes", () => {
    const nodes = [
      { id: "P2K1", label: "KuCoin", type: "dominant", value: 500000, labelType: "known_registry" },
      { id: "S3d2", label: "Saturn LP", type: "major", value: 200000, labelType: "contract" },
      { id: "P2K3", label: "Whale +", type: "large", value: 100000, labelType: "whale_accumulator" },
      { id: "P2K4", label: "Trader", type: "medium", value: 20000, labelType: "trader" },
      { id: "P2K5", label: "Holder", type: "minor", value: 500, labelType: "normal" },
    ];
    const links = [
      { source: "P2K1", target: "P2K3", transactionVolume: 5000, sentTransactions: 3 },
      { source: "S3d2", target: "P2K4", transactionVolume: 2000, sentTransactions: 2 },
    ];

    MAP_LENS_MODES.forEach((lensMode) => {
      const overlay = buildLensOverlay({
        lensMode,
        nodes,
        links,
        topMovers: [{ address: "P2K3", deltaBalance: 1000, deltaPct: 12 }],
        topMoversHorizon: "7d",
        colorTheme: "ghost-blue",
      });

      expect(overlay.lensMode).toBe(lensMode);
      const totalBucketCount = overlay.buckets.reduce(
        (sum, bucket) => sum + bucket.count,
        0,
      );
      expect(totalBucketCount).toBe(nodes.length);
      expect(overlay.nodeBucketMap.size).toBe(nodes.length);
    });
  });
});
