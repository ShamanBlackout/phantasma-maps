import { HOLDER_TYPES } from "../data/mockData";
import { formatCompactPercent } from "../lib/format";
import { resolveWalletIdentity } from "../lib/walletLabels";
import { getLensPalette } from "../theme/holderPalettes";

export const MAP_LENS_MODES = ["tier", "roles", "flow", "clusters"];

export const MAP_LENS_META = {
  tier: {
    key: "tier",
    shortLabel: "Tier",
    label: "Balance Tier",
    kicker: "Distribution legend",
    summary: "Spotlight wallets by supply concentration tier",
  },
  roles: {
    key: "roles",
    shortLabel: "Roles",
    label: "Behavioral Role",
    kicker: "Behavioral roles",
    summary: "Spotlight wallets by on-chain entity & behavioral role",
  },
  flow: {
    key: "flow",
    shortLabel: "Flow",
    label: "Accumulation / Flow",
    kicker: "Accumulation & flow",
    summary: "Spotlight net inflows, outflows, and top movers",
  },
  clusters: {
    key: "clusters",
    shortLabel: "Clusters",
    label: "Transfer Clusters",
    kicker: "Transfer clusters",
    summary: "Spotlight hub-damped wallet communities",
  },
};

const TIER_BUCKET_ORDER = ["minor", "medium", "large", "major", "dominant"];

const ROLE_BUCKET_META = [
  { key: "exchanges", label: "Exchanges & Treasury", shortLabel: "Exchanges" },
  { key: "contracts", label: "Contracts & DEX", shortLabel: "Contracts" },
  { key: "hubs", label: "Hubs & Collectors", shortLabel: "Hubs" },
  { key: "accumulators", label: "Accumulators", shortLabel: "Accumulators" },
  {
    key: "distributors",
    label: "Distributors & Traders",
    shortLabel: "Distributors",
  },
  { key: "standard", label: "Standard Holders", shortLabel: "Standard" },
];

const FLOW_BUCKET_META = [
  { key: "accumulating", label: "Accumulating", shortLabel: "Accumulating" },
  { key: "net_inflow", label: "Net Inflow", shortLabel: "Net Inflow" },
  { key: "balanced", label: "Balanced", shortLabel: "Balanced" },
  {
    key: "distributing",
    label: "Net Outflow / Distributing",
    shortLabel: "Distributing",
  },
  { key: "dormant", label: "Dormant", shortLabel: "Dormant" },
];

const EXCHANGE_ROLE_KEYS = new Set(["known_registry", "treasury"]);
const EXCHANGE_LABEL_PATTERN =
  /kucoin|gate\.?io|mexc|binance|coinex|bitget|okx|htx|huobi|exchange|treasury/i;
const CONTRACT_ROLE_KEYS = new Set(["contract", "vault", "burn"]);
const CONTRACT_LABEL_PATTERN =
  /saturn|dex|\blp\b|pool|router|staking|bridge|validator|vault|burn|contract/i;
const HUB_ROLE_KEYS = new Set(["hub", "receiver"]);
const ACCUMULATOR_ROLE_KEYS = new Set([
  "whale_accumulator",
  "accumulator",
  "inbound_activity",
]);
const DISTRIBUTOR_ROLE_KEYS = new Set([
  "whale_distributor",
  "distributor",
  "outbound_activity",
  "trader",
]);

export function normalizeMapLensMode(value) {
  const clean = String(value || "")
    .trim()
    .toLowerCase();
  return MAP_LENS_MODES.includes(clean) ? clean : "tier";
}

function getEndpointId(endpoint) {
  if (endpoint && typeof endpoint === "object") {
    return String(endpoint.id || "").trim();
  }
  return String(endpoint || "").trim();
}

function truncateClusterAnchorName(name, maxChars = 16) {
  const clean = String(name || "").trim();
  if (!clean) return "Unknown";
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(4, maxChars - 1))}…`;
}

/**
 * Maps a wallet node and its resolved identity into one of the 6 Behavioral Role buckets.
 */
export function classifyRoleBucket(node, identity = resolveWalletIdentity(node)) {
  const roleKey = String(identity?.roleKey || "").trim();
  const labelText = [
    identity?.primaryName,
    identity?.systemLabel,
    node?.label,
  ]
    .filter(Boolean)
    .join(" ");

  if (EXCHANGE_ROLE_KEYS.has(roleKey)) {
    return "exchanges";
  }

  if (Boolean(identity?.isContract) || CONTRACT_ROLE_KEYS.has(roleKey)) {
    return "contracts";
  }

  if (HUB_ROLE_KEYS.has(roleKey)) {
    return "hubs";
  }

  if (ACCUMULATOR_ROLE_KEYS.has(roleKey)) {
    return "accumulators";
  }

  if (DISTRIBUTOR_ROLE_KEYS.has(roleKey)) {
    return "distributors";
  }

  if (EXCHANGE_LABEL_PATTERN.test(labelText)) {
    return "exchanges";
  }

  if (CONTRACT_LABEL_PATTERN.test(labelText)) {
    return "contracts";
  }

  return "standard";
}

function computeNodeFlowStatsMap(links = []) {
  const statsMap = new Map();

  function ensureEntry(id) {
    let entry = statsMap.get(id);
    if (!entry) {
      entry = {
        inboundVolume: 0,
        outboundVolume: 0,
        inboundCount: 0,
        outboundCount: 0,
      };
      statsMap.set(id, entry);
    }
    return entry;
  }

  (Array.isArray(links) ? links : []).forEach((link) => {
    const sourceId = getEndpointId(link?.source);
    const targetId = getEndpointId(link?.target);
    if (!sourceId || !targetId || sourceId === targetId) return;

    const rawVol = Number(link?.transactionVolume ?? link?.value ?? 0);
    const vol = Number.isFinite(rawVol) && rawVol > 0 ? rawVol : 0;
    const rawTxCount = Number(
      link?.sentTransactions ?? link?.transactionCount ?? 1,
    );
    const txCount =
      Number.isFinite(rawTxCount) && rawTxCount > 0 ? rawTxCount : 1;

    const sourceStats = ensureEntry(sourceId);
    sourceStats.outboundVolume += vol;
    sourceStats.outboundCount += txCount;

    const targetStats = ensureEntry(targetId);
    targetStats.inboundVolume += vol;
    targetStats.inboundCount += txCount;
  });

  return statsMap;
}

/**
 * Scores a wallet into one of 5 Accumulation / Distribution flow buckets
 * combining Top Movers balance deltas, graph net transfer flow, and role signals.
 */
export function classifyFlowBucket(
  node,
  nodeFlowStats = null,
  topMoverEntry = null,
  identity = resolveWalletIdentity(node),
  topMoversHorizon = "7d",
) {
  const horizonLabel = String(topMoversHorizon || "7d").trim() || "7d";

  if (topMoverEntry) {
    const deltaBalance = Number(topMoverEntry?.deltaBalance ?? 0);
    if (Number.isFinite(deltaBalance) && deltaBalance !== 0) {
      const pctText = topMoverEntry?.isNewHolder
        ? "New Holder"
        : topMoverEntry?.deltaPct !== null &&
            topMoverEntry?.deltaPct !== undefined
          ? formatCompactPercent(topMoverEntry.deltaPct)
          : deltaBalance > 0
            ? "+Delta"
            : "-Delta";
      return {
        bucketKey: deltaBalance > 0 ? "accumulating" : "distributing",
        reason: `Top Mover ${pctText} (${horizonLabel})`,
      };
    }
  }

  const inVol = Number(nodeFlowStats?.inboundVolume || 0);
  const outVol = Number(nodeFlowStats?.outboundVolume || 0);
  const totalVol = inVol + outVol;

  const sentTx = Number(
    node?.sentTransactions ?? nodeFlowStats?.outboundCount ?? 0,
  );
  const receivedTx = Number(
    node?.receivedTransactions ?? nodeFlowStats?.inboundCount ?? 0,
  );
  const totalTx = Math.max(0, sentTx) + Math.max(0, receivedTx);

  if (totalVol > 0) {
    const ratio = (inVol - outVol) / totalVol;
    const pct = Math.round(ratio * 100);
    if (ratio >= 0.55) {
      return { bucketKey: "accumulating", reason: `Net flow +${pct}%` };
    }
    if (ratio >= 0.15) {
      return { bucketKey: "net_inflow", reason: `Net flow +${pct}%` };
    }
    if (ratio <= -0.15) {
      return { bucketKey: "distributing", reason: `Net flow ${pct}%` };
    }
    return {
      bucketKey: "balanced",
      reason: `Balanced (${pct >= 0 ? `+${pct}` : pct}%)`,
    };
  }

  if (totalTx > 0) {
    const ratio = (receivedTx - sentTx) / totalTx;
    if (ratio >= 0.55) {
      return { bucketKey: "accumulating", reason: "Inbound tx dominant" };
    }
    if (ratio >= 0.15) {
      return { bucketKey: "net_inflow", reason: "Net inbound tx" };
    }
    if (ratio <= -0.15) {
      return { bucketKey: "distributing", reason: "Net outbound tx" };
    }
    return { bucketKey: "balanced", reason: "Balanced tx activity" };
  }

  const roleKey = String(identity?.roleKey || "").trim();
  if (roleKey === "whale_accumulator" || roleKey === "accumulator") {
    return { bucketKey: "accumulating", reason: identity.roleFull };
  }
  if (roleKey === "inbound_activity") {
    return { bucketKey: "net_inflow", reason: identity.roleFull };
  }
  if (
    roleKey === "whale_distributor" ||
    roleKey === "distributor" ||
    roleKey === "outbound_activity"
  ) {
    return { bucketKey: "distributing", reason: identity.roleFull };
  }
  if (roleKey === "trader" || roleKey === "hub") {
    return { bucketKey: "balanced", reason: identity.roleFull };
  }

  return { bucketKey: "dormant", reason: "No observed flow" };
}

/**
 * Runs deterministic hub-damped weighted label propagation over transfer edges
 * so mega-hubs remain visible without collapsing distinct sub-communities into one cluster.
 */
export function detectTransferClusters(nodes = [], links = []) {
  const nodeById = new Map();
  (Array.isArray(nodes) ? nodes : []).forEach((node) => {
    const id = String(node?.id || "").trim();
    if (!id) return;
    nodeById.set(id, node);
  });

  if (!nodeById.size) {
    return {
      topClusters: [],
      otherClusterMembers: new Set(),
      isolatedMembers: new Set(),
      nodeClusterBucket: new Map(),
      clusterByNodeId: new Map(),
      clusterAnchorByKey: new Map(),
    };
  }

  const rawAdjacency = new Map();
  const internalEdgeStrength = new Map();

  function addUndirectedEdge(u, v, rawStrength) {
    let uMap = rawAdjacency.get(u);
    if (!uMap) {
      uMap = new Map();
      rawAdjacency.set(u, uMap);
    }
    uMap.set(v, (uMap.get(v) || 0) + rawStrength);
  }

  (Array.isArray(links) ? links : []).forEach((link) => {
    const u = getEndpointId(link?.source);
    const v = getEndpointId(link?.target);
    if (!u || !v || u === v || !nodeById.has(u) || !nodeById.has(v)) {
      return;
    }

    const vol = Math.max(0, Number(link?.transactionVolume ?? link?.value ?? 0) || 0);
    const txCount = Math.max(
      1,
      Number(link?.sentTransactions ?? link?.transactionCount ?? 1) || 1,
    );
    const rawStrength = Math.log1p(vol) + Math.log1p(txCount);

    addUndirectedEdge(u, v, rawStrength);
    addUndirectedEdge(v, u, rawStrength);

    const pairKey = u < v ? `${u}|${v}` : `${v}|${u}`;
    internalEdgeStrength.set(
      pairKey,
      (internalEdgeStrength.get(pairKey) || 0) + vol + txCount,
    );
  });

  const degreeById = new Map();
  const isolatedMembers = new Set();
  const connectedIds = [];

  nodeById.forEach((_, id) => {
    const neighbors = rawAdjacency.get(id);
    const degree = neighbors ? neighbors.size : 0;
    degreeById.set(id, degree);
    if (degree === 0) {
      isolatedMembers.add(id);
    } else {
      connectedIds.push(id);
    }
  });

  // Sort peripheral nodes before mega-hubs so cliques coalesce before hubs propagate
  connectedIds.sort((a, b) => {
    const degDiff = (degreeById.get(a) || 0) - (degreeById.get(b) || 0);
    if (degDiff !== 0) return degDiff;
    const valA = Number(nodeById.get(a)?.value) || 0;
    const valB = Number(nodeById.get(b)?.value) || 0;
    if (valB !== valA) return valB - valA;
    return a.localeCompare(b);
  });

  const dampedAdjacency = new Map();
  connectedIds.forEach((u) => {
    const degU = degreeById.get(u) || 1;
    const weightedNeighbors = [];
    rawAdjacency.get(u).forEach((rawStrength, v) => {
      const degV = degreeById.get(v) || 1;
      const dampedWeight = rawStrength / Math.pow(Math.max(1, degU * degV), 0.35);
      weightedNeighbors.push({ id: v, weight: dampedWeight });
    });
    dampedAdjacency.set(u, weightedNeighbors);
  });

  const labelOf = new Map();
  connectedIds.forEach((id) => labelOf.set(id, id));

  const maxIterations = 14;
  for (let pass = 0; pass < maxIterations; pass += 1) {
    let changed = 0;

    for (let i = 0; i < connectedIds.length; i += 1) {
      const id = connectedIds[i];
      const neighbors = dampedAdjacency.get(id);
      if (!neighbors || !neighbors.length) continue;

      const weightByLabel = new Map();
      let maxNeighborWeight = 0;
      for (let j = 0; j < neighbors.length; j += 1) {
        const neighbor = neighbors[j];
        const neighborLabel = labelOf.get(neighbor.id);
        const nextWeight = (weightByLabel.get(neighborLabel) || 0) + neighbor.weight;
        weightByLabel.set(neighborLabel, nextWeight);
        if (nextWeight > maxNeighborWeight) {
          maxNeighborWeight = nextWeight;
        }
      }

      const currentLabel = labelOf.get(id);
      if (weightByLabel.has(currentLabel)) {
        // Small self-inertia breaks exact ties deterministically in favor of stability
        weightByLabel.set(
          currentLabel,
          weightByLabel.get(currentLabel) + maxNeighborWeight * 0.05,
        );
      }

      let bestLabel = currentLabel;
      let bestScore = -1;

      weightByLabel.forEach((score, candidateLabel) => {
        if (score > bestScore + 1e-12) {
          bestScore = score;
          bestLabel = candidateLabel;
          return;
        }
        if (Math.abs(score - bestScore) <= 1e-12) {
          const valCand = Number(nodeById.get(candidateLabel)?.value) || 0;
          const valBest = Number(nodeById.get(bestLabel)?.value) || 0;
          if (valCand > valBest || (valCand === valBest && candidateLabel < bestLabel)) {
            bestLabel = candidateLabel;
          }
        }
      });

      if (bestLabel !== currentLabel) {
        labelOf.set(id, bestLabel);
        changed += 1;
      }
    }

    if (changed === 0) {
      break;
    }
  }

  const rawGroups = new Map();
  connectedIds.forEach((id) => {
    const communityLabel = labelOf.get(id);
    let members = rawGroups.get(communityLabel);
    if (!members) {
      members = [];
      rawGroups.set(communityLabel, members);
    }
    members.push(id);
  });

  const multiCommunities = [];
  rawGroups.forEach((members) => {
    if (members.length < 2) {
      members.forEach((id) => isolatedMembers.add(id));
      return;
    }

    const memberSet = new Set(members);
    let totalBalance = 0;
    let anchorId = members[0];
    let anchorScore = -1;

    members.forEach((id) => {
      const node = nodeById.get(id);
      const val = Math.max(0, Number(node?.value) || 0);
      totalBalance += val;
      const identity = resolveWalletIdentity(node);
      const verifiedBoost = identity.systemLabel ? 1.25 : 1;
      const candidateAnchorScore = (val + 1) * verifiedBoost;
      if (
        candidateAnchorScore > anchorScore ||
        (candidateAnchorScore === anchorScore && id < anchorId)
      ) {
        anchorScore = candidateAnchorScore;
        anchorId = id;
      }
    });

    let internalFlow = 0;
    members.forEach((u) => {
      const neighbors = rawAdjacency.get(u);
      if (!neighbors) return;
      neighbors.forEach((_, v) => {
        if (u < v && memberSet.has(v)) {
          const pairKey = `${u}|${v}`;
          internalFlow += internalEdgeStrength.get(pairKey) || 0;
        }
      });
    });

    const compositeScore =
      Math.log1p(totalBalance) * 2 +
      Math.log1p(internalFlow) * 1.5 +
      members.length * 1.25;

    multiCommunities.push({
      members: memberSet,
      size: members.length,
      totalBalance,
      internalFlow,
      compositeScore,
      anchorId,
    });
  });

  multiCommunities.sort((a, b) => {
    if (b.compositeScore !== a.compositeScore) {
      return b.compositeScore - a.compositeScore;
    }
    if (b.size !== a.size) return b.size - a.size;
    return a.anchorId.localeCompare(b.anchorId);
  });

  const topCommunities = multiCommunities.slice(0, 6);
  const overflowCommunities = multiCommunities.slice(6);

  const nodeClusterBucket = new Map();
  const clusterByNodeId = new Map();
  const clusterAnchorByKey = new Map();
  const topClusters = [];
  const otherClusterMembers = new Set();

  topCommunities.forEach((community, index) => {
    const key = `cluster_${index}`;
    const anchorNode = nodeById.get(community.anchorId);
    const anchorIdentity = resolveWalletIdentity(anchorNode);
    const anchorName = truncateClusterAnchorName(anchorIdentity.primaryName);
    const label = `#${index + 1} · ${anchorName}`;
    const shortLabel = `#${index + 1}`;

    topClusters.push({
      key,
      label,
      shortLabel,
      anchorId: community.anchorId,
      members: community.members,
    });
    clusterAnchorByKey.set(key, community.anchorId);

    community.members.forEach((id) => {
      nodeClusterBucket.set(id, key);
      clusterByNodeId.set(id, key);
    });
  });

  overflowCommunities.forEach((community, overflowIndex) => {
    const subKey = `other_${overflowIndex}`;
    community.members.forEach((id) => {
      otherClusterMembers.add(id);
      nodeClusterBucket.set(id, "other_clusters");
      clusterByNodeId.set(id, subKey);
    });
  });

  isolatedMembers.forEach((id) => {
    nodeClusterBucket.set(id, "isolated");
  });

  return {
    topClusters,
    otherClusterMembers,
    isolatedMembers,
    nodeClusterBucket,
    clusterByNodeId,
    clusterAnchorByKey,
  };
}

/**
 * Builds the active map coloring and legend summary for the chosen lens mode.
 */
export function buildLensOverlay({
  lensMode = "tier",
  nodes = [],
  links = [],
  topMovers = [],
  topMoversHorizon = "7d",
  colorTheme = "dark",
} = {}) {
  const normalizedLens = normalizeMapLensMode(lensMode);
  const meta = MAP_LENS_META[normalizedLens];
  const palette = getLensPalette(normalizedLens, colorTheme);
  const safeNodes = Array.isArray(nodes) ? nodes : [];

  const buckets = [];
  const bucketByKey = new Map();
  const nodeBucketMap = new Map();
  let clusterByNodeId = new Map();

  function registerBucket(def) {
    const entry = {
      key: def.key,
      label: def.label,
      shortLabel: def.shortLabel || def.label,
      color: def.color || palette[def.key] || "#38d9e8",
      count: 0,
      members: new Set(),
      ...(def.anchorId ? { anchorId: def.anchorId } : {}),
    };
    buckets.push(entry);
    bucketByKey.set(entry.key, entry);
    return entry;
  }

  function assignNode(id, bucketKey, reason = "") {
    const bucket = bucketByKey.get(bucketKey);
    if (!bucket) return;
    bucket.members.add(id);
    bucket.count = bucket.members.size;
    nodeBucketMap.set(id, {
      bucketKey,
      label: bucket.label,
      shortLabel: bucket.shortLabel,
      color: bucket.color,
      reason,
    });
  }

  if (normalizedLens === "tier") {
    TIER_BUCKET_ORDER.forEach((tierKey) => {
      registerBucket({
        key: tierKey,
        label: HOLDER_TYPES[tierKey]?.label || tierKey,
        shortLabel: HOLDER_TYPES[tierKey]?.label || tierKey,
        color: palette[tierKey] || HOLDER_TYPES[tierKey]?.color || "#74b9ff",
      });
    });

    safeNodes.forEach((node) => {
      const id = String(node?.id || "").trim();
      if (!id) return;
      const tierKey = bucketByKey.has(String(node?.type || "minor"))
        ? String(node.type)
        : "minor";
      assignNode(id, tierKey);
    });
  } else if (normalizedLens === "roles") {
    ROLE_BUCKET_META.forEach((roleDef) => {
      registerBucket({
        key: roleDef.key,
        label: roleDef.label,
        shortLabel: roleDef.shortLabel,
        color: palette[roleDef.key],
      });
    });

    safeNodes.forEach((node) => {
      const id = String(node?.id || "").trim();
      if (!id) return;
      const identity = resolveWalletIdentity(node);
      const roleBucketKey = classifyRoleBucket(node, identity);
      assignNode(id, roleBucketKey, identity.roleFull || "");
    });
  } else if (normalizedLens === "flow") {
    FLOW_BUCKET_META.forEach((flowDef) => {
      registerBucket({
        key: flowDef.key,
        label: flowDef.label,
        shortLabel: flowDef.shortLabel,
        color: palette[flowDef.key],
      });
    });

    const flowStatsByNodeId = computeNodeFlowStatsMap(links);
    const moverByAddress = new Map();
    (Array.isArray(topMovers) ? topMovers : []).forEach((item) => {
      const addr = String(item?.address || "").trim();
      if (addr && !moverByAddress.has(addr)) {
        moverByAddress.set(addr, item);
      }
    });

    safeNodes.forEach((node) => {
      const id = String(node?.id || "").trim();
      if (!id) return;
      const identity = resolveWalletIdentity(node);
      const { bucketKey, reason } = classifyFlowBucket(
        node,
        flowStatsByNodeId.get(id) || null,
        moverByAddress.get(id) || null,
        identity,
        topMoversHorizon,
      );
      assignNode(id, bucketKey, reason);
    });
  } else {
    const clusterResult = detectTransferClusters(safeNodes, links);
    clusterByNodeId = clusterResult.clusterByNodeId;

    clusterResult.topClusters.forEach((clusterDef) => {
      registerBucket({
        key: clusterDef.key,
        label: clusterDef.label,
        shortLabel: clusterDef.shortLabel,
        color: palette[clusterDef.key] || "#38d9e8",
        anchorId: clusterDef.anchorId,
      });
    });
    registerBucket({
      key: "other_clusters",
      label: "Other Clusters",
      shortLabel: "Other",
      color: palette.other_clusters || "#6f86a6",
    });
    registerBucket({
      key: "isolated",
      label: "Isolated",
      shortLabel: "Isolated",
      color: palette.isolated || "#465872",
    });

    safeNodes.forEach((node) => {
      const id = String(node?.id || "").trim();
      if (!id) return;
      const bucketKey = clusterResult.nodeClusterBucket.get(id) || "isolated";
      const bucket = bucketByKey.get(bucketKey);
      const reason =
        bucketKey === "isolated"
          ? "No transfer edges"
          : bucketKey === "other_clusters"
            ? "Secondary cluster"
            : bucket?.label || "";
      assignNode(id, bucketKey, reason);
    });
  }

  return {
    lensMode: normalizedLens,
    meta,
    buckets,
    bucketByKey,
    nodeBucketMap,
    clusterByNodeId,
  };
}
