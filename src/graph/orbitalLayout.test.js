import { describe, expect, it } from "vitest";
import {
  assignOrbitalTargets,
  classifyOrbitalNode,
  computeOrbitalRadii,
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
});
