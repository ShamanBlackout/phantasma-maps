import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";
import { resolveWalletIdentity } from "../lib/walletLabels";

export const TREEMAP_GROUPS = [
  { key: "exchanges", title: "EXCHANGES & TREASURY", priority: 0 },
  { key: "dex_contracts", title: "DEX & CONTRACTS", priority: 1 },
  { key: "whales", title: "WHALE CLUSTER", priority: 2 },
  { key: "holders", title: "TOP HOLDERS", priority: 3 },
];

const GROUP_META_BY_KEY = new Map(
  TREEMAP_GROUPS.map((group) => [group.key, group]),
);

const EXCHANGE_ROLE_KEYS = new Set(["treasury", "hub", "known_registry"]);
const EXCHANGE_LABEL_PATTERN =
  /kucoin|gate\.?io|mexc|binance|coinex|bitget|okx|htx|huobi|exchange|treasury/i;
const DEX_CONTRACT_ROLE_KEYS = new Set(["vault", "contract", "burn"]);
const DEX_CONTRACT_LABEL_PATTERN =
  /saturn|dex|\blp\b|pool|router|staking|bridge|validator|vault|burn|contract/i;
const WHALE_ROLE_KEYS = new Set([
  "whale_accumulator",
  "whale_distributor",
  "distributor",
  "receiver",
]);

/**
 * Assigns a wallet node to a Finviz-style treemap cluster category.
 */
export function classifyTreemapGroup(
  node,
  identity = resolveWalletIdentity(node),
) {
  const roleKey = String(identity?.roleKey || "").trim();
  const labelText = [
    identity?.primaryName,
    identity?.systemLabel,
    node?.label,
  ]
    .filter(Boolean)
    .join(" ");
  const nodeType = String(node?.type || "minor").trim();

  if (
    EXCHANGE_ROLE_KEYS.has(roleKey) ||
    EXCHANGE_LABEL_PATTERN.test(labelText)
  ) {
    return "exchanges";
  }

  if (
    Boolean(identity?.isContract) ||
    DEX_CONTRACT_ROLE_KEYS.has(roleKey) ||
    DEX_CONTRACT_LABEL_PATTERN.test(labelText)
  ) {
    return "dex_contracts";
  }

  if (
    nodeType === "dominant" ||
    nodeType === "major" ||
    nodeType === "large" ||
    WHALE_ROLE_KEYS.has(roleKey)
  ) {
    return "whales";
  }

  return "holders";
}

function getNodeNumericValue(node) {
  const visual = Number(node?.visualValue);
  if (Number.isFinite(visual) && visual > 0) return visual;
  const raw = Number(node?.value);
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

function computeSharePct(node, currentSupply, totalDiscovered) {
  const value = Number(node?.value);
  const supply = Number(currentSupply);
  if (Number.isFinite(supply) && supply > 0 && Number.isFinite(value)) {
    return Math.max(0, (value / supply) * 100);
  }
  const nodePct = Number(node?.pct);
  if (Number.isFinite(nodePct) && nodePct >= 0) {
    return nodePct;
  }
  if (totalDiscovered > 0 && Number.isFinite(value)) {
    return Math.max(0, (value / totalDiscovered) * 100);
  }
  return 0;
}

/**
 * Counts wallet nodes across the 4 Treemap cluster categories plus total `all`.
 */
export function summarizeTreemapGroups(nodes = []) {
  const counts = {
    all: 0,
    exchanges: 0,
    dex_contracts: 0,
    whales: 0,
    holders: 0,
  };
  if (!Array.isArray(nodes) || !nodes.length) {
    return counts;
  }

  nodes.forEach((node) => {
    const id = String(node?.id || "").trim();
    if (!id) return;
    const groupKey = classifyTreemapGroup(node);
    counts.all += 1;
    if (Object.hasOwn(counts, groupKey)) {
      counts[groupKey] += 1;
    }
  });

  return counts;
}

/**
 * Computes a nested cluster + wallet squarified treemap layout sized to width × height.
 * When `activeGroup` is a specific cluster key, only that cluster is expanded to fill the viewport.
 */
export function computeTreemapLayout({
  nodes = [],
  width = 390,
  height = 560,
  currentSupply = 0,
  activeGroup = "all",
}) {
  if (!Array.isArray(nodes) || !nodes.length) {
    return { groups: [], tiles: [] };
  }

  const safeWidth = Math.max(120, Number(width) || 390);
  const safeHeight = Math.max(140, Number(height) || 560);
  const normalizedGroup = String(activeGroup || "all").trim() || "all";

  const totalDiscovered = nodes.reduce(
    (sum, node) => sum + Math.max(0, Number(node?.value) || 0),
    0,
  );

  const groupedChildren = new Map(
    TREEMAP_GROUPS.map((group) => [group.key, []]),
  );
  const activeEntries = [];

  nodes.forEach((node) => {
    const id = String(node?.id || "").trim();
    if (!id) return;
    const identity = resolveWalletIdentity(node);
    const groupKey = classifyTreemapGroup(node, identity);
    if (normalizedGroup !== "all" && groupKey !== normalizedGroup) {
      return;
    }
    const rawVal = getNodeNumericValue(node);
    const sharePct = computeSharePct(node, currentSupply, totalDiscovered);

    const entry = {
      id,
      node,
      identity,
      groupKey,
      rawVal,
      sharePct,
      areaWeight: 1,
    };
    activeEntries.push(entry);
    groupedChildren.get(groupKey).push(entry);
  });

  if (!activeEntries.length) {
    return { groups: [], tiles: [] };
  }

  const positiveValues = activeEntries
    .map((entry) => entry.rawVal)
    .filter((v) => v > 0)
    .sort((a, b) => b - a);
  const maxVal = positiveValues[0] || 1;
  const minFloor = Math.max(maxVal * 0.025, 1e-6);

  activeEntries.forEach((entry) => {
    entry.areaWeight = Math.pow(Math.max(entry.rawVal, minFloor), 0.55);
  });

  const nonEmptyGroups = TREEMAP_GROUPS.map((group) => {
    const children = groupedChildren.get(group.key) || [];
    if (!children.length) return null;
    children.sort((a, b) => {
      if (b.rawVal !== a.rawVal) return b.rawVal - a.rawVal;
      return a.id.localeCompare(b.id);
    });
    const groupSharePct = children.reduce((sum, item) => sum + item.sharePct, 0);
    return {
      key: group.key,
      title: group.title,
      priority: group.priority,
      sharePct: groupSharePct,
      children,
    };
  }).filter(Boolean);

  if (!nonEmptyGroups.length) {
    return { groups: [], tiles: [] };
  }

  const root = hierarchy({
      key: "root",
      children: nonEmptyGroups,
    })
    .sum((entry) => (entry.children ? 0 : entry.areaWeight || 1))
    .sort((a, b) => {
      const aPriority = a.data?.priority;
      const bPriority = b.data?.priority;
      if (Number.isFinite(aPriority) && Number.isFinite(bPriority)) {
        if (b.value !== a.value) return b.value - a.value;
        return aPriority - bPriority;
      }
      return (b.value || 0) - (a.value || 0);
    });

  const treemapGen = treemap()
    .tile(treemapSquarify.ratio(1.15))
    .size([safeWidth, safeHeight])
    .paddingOuter(5)
    .paddingTop(18)
    .paddingInner(4)
    .round(true);

  treemapGen(root);

  const groups = (root.children || []).map((groupNode) => {
    const meta = GROUP_META_BY_KEY.get(groupNode.data.key) || {
      key: groupNode.data.key,
      title: String(groupNode.data.title || "GROUP"),
    };
    return {
      key: meta.key,
      title: meta.title,
      sharePct: groupNode.data.sharePct || 0,
      x0: groupNode.x0,
      y0: groupNode.y0,
      x1: groupNode.x1,
      y1: groupNode.y1,
      width: Math.max(0, groupNode.x1 - groupNode.x0),
      height: Math.max(0, groupNode.y1 - groupNode.y0),
    };
  });

  const tiles = root.leaves().map((leaf) => {
    const widthPx = Math.max(0, leaf.x1 - leaf.x0);
    const heightPx = Math.max(0, leaf.y1 - leaf.y0);
    return {
      id: leaf.data.id,
      node: leaf.data.node,
      identity: leaf.data.identity,
      groupKey: leaf.data.groupKey,
      sharePct: leaf.data.sharePct,
      x0: leaf.x0,
      y0: leaf.y0,
      x1: leaf.x1,
      y1: leaf.y1,
      width: widthPx,
      height: heightPx,
      cx: leaf.x0 + widthPx / 2,
      cy: leaf.y0 + heightPx / 2,
    };
  });

  return { groups, tiles };
}
