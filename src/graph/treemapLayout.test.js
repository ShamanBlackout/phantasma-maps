import { describe, expect, it } from "vitest";
import {
  classifyTreemapGroup,
  computeTreemapLayout,
  summarizeTreemapGroups,
} from "./treemapLayout";

describe("treemapLayout", () => {
  it("groups exchanges, contracts/DEX vaults, whales, and regular holders cleanly", () => {
    expect(
      classifyTreemapGroup({
        id: "P2K1",
        label: "KuCoin Hot",
        type: "dominant",
      }),
    ).toBe("exchanges");

    expect(
      classifyTreemapGroup({
        id: "S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA",
        label: "Saturn Vault",
        type: "major",
      }),
    ).toBe("dex_contracts");

    expect(
      classifyTreemapGroup({
        id: "P2K2",
        label: "P2K2...abc",
        type: "large",
      }),
    ).toBe("whales");

    expect(
      classifyTreemapGroup({
        id: "P2K3",
        label: "P2K3...xyz",
        type: "minor",
      }),
    ).toBe("holders");
  });

  it("computes non-overlapping proportional tiles fitting inside viewport bounds", () => {
    const nodes = [
      { id: "kucoin", label: "KuCoin", value: 1420, type: "dominant" },
      {
        id: "S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA",
        label: "Saturn Vault",
        value: 860,
        type: "major",
      },
      { id: "whale1", label: "Whale #1", value: 410, type: "large" },
      { id: "holder1", label: "P2K4...999", value: 8, type: "minor" },
    ];

    const { groups, tiles } = computeTreemapLayout({
      nodes,
      width: 390,
      height: 540,
      currentSupply: 10000,
    });

    expect(groups).toHaveLength(4);
    expect(tiles).toHaveLength(4);

    tiles.forEach((tile) => {
      expect(tile.x0).toBeGreaterThanOrEqual(0);
      expect(tile.y0).toBeGreaterThanOrEqual(0);
      expect(tile.x1).toBeLessThanOrEqual(390);
      expect(tile.y1).toBeLessThanOrEqual(540);
      expect(tile.width).toBeGreaterThan(0);
      expect(tile.height).toBeGreaterThan(0);
    });

    const kucoinTile = tiles.find((t) => t.id === "kucoin");
    const holderTile = tiles.find((t) => t.id === "holder1");
    expect(kucoinTile.width * kucoinTile.height).toBeGreaterThan(
      holderTile.width * holderTile.height,
    );
  });

  it("handles empty or zero-balance datasets without NaN geometry", () => {
    expect(
      computeTreemapLayout({ nodes: [], width: 390, height: 540 }),
    ).toEqual({ groups: [], tiles: [] });

    const { tiles } = computeTreemapLayout({
      nodes: [{ id: "zero", label: "Zero", value: 0, type: "minor" }],
      width: 320,
      height: 400,
      currentSupply: 0,
    });
    expect(tiles).toHaveLength(1);
    expect(Number.isFinite(tiles[0].cx)).toBe(true);
    expect(Number.isFinite(tiles[0].cy)).toBe(true);
  });

  it("summarizes cluster counts and expands a single filtered cluster to full treemap bounds", () => {
    const nodes = [
      { id: "kucoin", label: "KuCoin", value: 1420, type: "dominant" },
      {
        id: "S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA",
        label: "Saturn Vault",
        value: 860,
        type: "major",
      },
      { id: "whale1", label: "Whale #1", value: 410, type: "large" },
      { id: "whale2", label: "Whale #2", value: 320, type: "large" },
      { id: "holder1", label: "P2K4...999", value: 8, type: "minor" },
    ];

    expect(summarizeTreemapGroups(nodes)).toEqual({
      all: 5,
      exchanges: 1,
      dex_contracts: 1,
      whales: 2,
      holders: 1,
    });

    const filtered = computeTreemapLayout({
      nodes,
      width: 390,
      height: 540,
      currentSupply: 10000,
      activeGroup: "whales",
    });

    expect(filtered.groups).toHaveLength(1);
    expect(filtered.groups[0].key).toBe("whales");
    expect(filtered.groups[0].width).toBeGreaterThanOrEqual(370);
    expect(filtered.groups[0].height).toBeGreaterThanOrEqual(510);
    expect(filtered.tiles.map((t) => t.id)).toEqual(["whale1", "whale2"]);
  });
});
