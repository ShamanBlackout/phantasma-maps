import { describe, expect, it } from "vitest";
import {
  assignOrbitalTargets,
  classifyOrbitalNode,
  computeOrbitalRadii,
  resolveOrbitalLabelPlacements,
  selectIdleOrbitalLinks,
} from "./orbitalLayout";

describe("orbitalLayout", () => {
  it("classifies contracts and vaults as inner diamonds, dominant exchanges as inner hexes, whales as octagons, and retail as sparks", () => {
    const contractVault = classifyOrbitalNode({
      id: "S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA",
      label: "Saturn Vault",
      type: "major",
      pct: "8.60",
    });
    expect(contractVault.shape).toBe("diamond");
    expect(contractVault.ring).toBe(0);

    const kucoin = classifyOrbitalNode({
      id: "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
      label: "KuCoin",
      labelType: "hub",
      labelSource: "known_registry",
      type: "dominant",
      pct: "14.20",
    });
    expect(kucoin.shape).toBe("hex");
    expect(kucoin.ring).toBe(0);

    const whale = classifyOrbitalNode({
      id: "P2Kd4TsHvN8wMqBbCpRsuY3K7Je5FXZ9kQ6Lmj4WXyz",
      label: "Whale #1",
      type: "large",
      pct: "2.40",
    });
    expect(whale.shape).toBe("octagon");
    expect(whale.ring).toBe(1);

    const retail = classifyOrbitalNode({
      id: "P2K999111222333444555666777888999aaabbbccc",
      label: "P2K9...ccc",
      type: "minor",
      pct: "0.04",
    });
    expect(retail.shape).toBe("spark");
    expect(retail.ring).toBe(2);
  });

  it("anchors isSearchRoot at center (ring -1, orbitRadius 0) and spaces rings deterministically", () => {
    const nodes = [
      { id: "root", label: "Root", value: 500, type: "major", isSearchRoot: true },
      { id: "inner", label: "Treasury", value: 400, type: "dominant" },
      { id: "whale", label: "Whale", value: 120, type: "large" },
      { id: "small", label: "P2K1...xyz", value: 5, type: "minor" },
    ];

    const radii = assignOrbitalTargets(nodes, 1000, 700, (n) => n.value);
    expect(radii.rInner).toBeGreaterThan(0);
    expect(radii.rMid).toBeGreaterThan(radii.rInner);
    expect(radii.rOuter).toBeGreaterThan(radii.rMid);

    expect(nodes[0].orbitalRing).toBe(-1);
    expect(nodes[0].orbitRadius).toBe(0);
    expect(nodes[0].x).toBe(500);
    expect(nodes[0].y).toBe(350);

    expect(nodes[1].orbitalRing).toBe(0);
    expect(nodes[1].orbitRadius).toBe(radii.rInner);
    expect(nodes[2].orbitalRing).toBe(1);
    expect(nodes[2].orbitRadius).toBe(radii.rMid);
    expect(nodes[3].orbitalRing).toBe(2);
    expect(nodes[3].orbitRadius).toBe(radii.rOuter);
  });

  it("expands outer ring bands smoothly when outer bucket has more than 36 wallets", () => {
    const radii = computeOrbitalRadii(900, 650, { 2: 90 });
    expect(radii.outerRingBands).toBe(3);
    expect(radii.rOuterMax).toBeGreaterThan(radii.rOuter);
  });

  it("selects top-N highest-volume links deterministically when idle", () => {
    const links = [
      { source: "a", target: "b", transactionVolume: 12 },
      { source: "c", target: "d", transactionVolume: 850 },
      { source: "e", target: "f", transactionVolume: 420 },
      { source: "g", target: "h", transactionVolume: 420 },
      { source: "i", target: "j", transactionVolume: 5 },
    ];
    const selected = selectIdleOrbitalLinks(links, 2);
    expect(selected.size).toBe(2);
    expect(selected.has(links[1])).toBe(true);
    expect(selected.has(links[2])).toBe(true);
    expect(selected.has(links[0])).toBe(false);
    expect(selectIdleOrbitalLinks([], 5).size).toBe(0);
  });

  it("shifts colliding adjacent labels to free slots and drops low-priority overlap when saturated", () => {
    const placed = resolveOrbitalLabelPlacements([
      { id: "inner-a", x: 200, y: 200, radius: 14, width: 70, height: 22, priority: 120 },
      { id: "inner-b", x: 205, y: 205, radius: 14, width: 70, height: 22, priority: 60 },
      // Block above, right, and left slots around (200, 200)
      { id: "top-block", x: 200, y: 148, radius: 10, width: 80, height: 24, priority: 90 },
      { id: "right-block", x: 250, y: 173, radius: 10, width: 90, height: 24, priority: 90 },
      { id: "left-block", x: 150, y: 173, radius: 10, width: 90, height: 24, priority: 90 },
      // Lower-priority node at (200, 200) whose 4 cardinal slots are all occluded
      { id: "crowded", x: 200, y: 200, radius: 8, width: 70, height: 22, priority: 10 },
    ]);

    expect(placed.has("inner-a")).toBe(true);
    expect(placed.get("inner-a").textAlign).toBe("center");
    // inner-b cannot sit at default below-center on top of inner-a, so it shifts to a free cardinal side
    expect(placed.has("inner-b")).toBe(true);
    const bPlacement = placed.get("inner-b");
    expect(
      bPlacement.anchorY !== placed.get("inner-a").anchorY ||
        bPlacement.anchorX !== placed.get("inner-a").anchorX,
    ).toBe(true);
    // Low-priority completely occluded node is skipped instead of overlapping
    expect(placed.has("crowded")).toBe(false);
  });
});
