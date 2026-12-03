import { resolveWalletIdentity } from "../lib/walletLabels";

const CONTRACT_ROLE_KEYS = new Set(["vault", "treasury", "contract", "burn"]);
const INNER_ROLE_KEYS = new Set([
  "hub",
  "treasury",
  "vault",
  "known_registry",
]);
const WHALE_ROLE_KEYS = new Set([
  "whale_accumulator",
  "whale_distributor",
  "distributor",
  "receiver",
]);
const CONTRACT_LABEL_PATTERN =
  /vault|treasury|staking|bridge|burn|saturn|router|pool|\blp\b/i;

/**
 * Classifies a wallet node into a Concentric Orbital Radar tier and geometric glyph.
 * Shapes: "hex" (6-sided), "diamond" (4-sided rotated), "octagon" (8-sided), "spark" (4-point star).
 * Rings: -1 = center search root, 0 = inner entities, 1 = middle whales, 2 = outer holders.
 */
export function classifyOrbitalNode(node, identity = resolveWalletIdentity(node)) {
  const roleKey = String(identity?.roleKey || "").trim();
  const labelText = [
    identity?.primaryName,
    identity?.systemLabel,
    node?.label,
  ]
    .filter(Boolean)
    .join(" ");
  const nodeType = String(node?.type || "minor").trim();
  const isContractLike =
    Boolean(identity?.isContract) ||
    CONTRACT_ROLE_KEYS.has(roleKey) ||
    CONTRACT_LABEL_PATTERN.test(labelText);

  let shape = "spark";
  if (node?.isSearchRoot) {
    shape = isContractLike ? "diamond" : "hex";
  } else if (isContractLike) {
    shape = "diamond";
  } else if (
    nodeType === "dominant" ||
    nodeType === "major" ||
    roleKey === "hub" ||
    roleKey === "known_registry"
  ) {
    shape = "hex";
  } else if (nodeType === "large" || WHALE_ROLE_KEYS.has(roleKey)) {
    shape = "octagon";
  }

  let ring = 2;
  if (node?.isSearchRoot) {
    ring = -1;
  } else if (
    nodeType === "dominant" ||
    nodeType === "major" ||
    shape === "diamond" ||
    INNER_ROLE_KEYS.has(roleKey)
  ) {
    ring = 0;
  } else if (
    nodeType === "large" ||
    shape === "octagon" ||
    nodeType === "medium"
  ) {
    ring = 1;
  }

  return { ring, shape, identity };
}

/**
 * Computes balanced concentric radar ring radii for the active viewport dimensions.
 */
export function computeOrbitalRadii(width, height, ringCounts = {}) {
  const safeWidth = Math.max(320, Number(width) || 900);
  const safeHeight = Math.max(240, Number(height) || 650);
  const minDim = Math.min(safeWidth, safeHeight);

  const rInner = Math.max(115, minDim * 0.21);
  const rMid = Math.max(rInner + 84, minDim * 0.37);
  const outerCount = Number(ringCounts?.[2] ?? ringCounts?.outer ?? 0);
  const outerRingBands = outerCount > 36 ? Math.min(4, Math.ceil(outerCount / 36)) : 1;
  const rOuter = Math.max(rMid + 86, minDim * 0.52);
  const rOuterMax = rOuter + (outerRingBands - 1) * 44;
  const compassRadius = rOuterMax + 34;

  return {
    rInner,
    rMid,
    rOuter,
    rOuterMax,
    outerRingBands,
    compassRadius,
  };
}

function computeTacticalHitRadius(ring, value, maxValue) {
  const safeMax = Math.max(1e-9, Number(maxValue) || 1);
  const ratio = Math.max(0, Math.min(1, Math.sqrt(Math.max(0, value) / safeMax)));

  if (ring === -1) {
    return 24;
  }
  if (ring === 0) {
    return Math.round((14 + ratio * 12) * 10) / 10;
  }
  if (ring === 1) {
    return Math.round((9 + ratio * 7) * 10) / 10;
  }
  return Math.round((4.5 + ratio * 4) * 10) / 10;
}

/**
 * Annotates simulation nodes with orbital tier metadata, tactical hit radii,
 * target orbit radii, and deterministic initial ring coordinates.
 */
export function assignOrbitalTargets(
  simNodes,
  width,
  height,
  getRenderValue = (node) => Number(node?.value) || 0,
) {
  if (!Array.isArray(simNodes) || !simNodes.length) {
    return computeOrbitalRadii(width, height, {});
  }

  const safeWidth = Math.max(320, Number(width) || 900);
  const safeHeight = Math.max(240, Number(height) || 650);
  const cx = safeWidth / 2;
  const cy = safeHeight / 2;

  let maxValue = 0;
  const buckets = { 0: [], 1: [], 2: [] };

  simNodes.forEach((node) => {
    const val = Math.max(0, Number(getRenderValue(node)) || 0);
    if (val > maxValue) maxValue = val;
    const { ring, shape, identity } = classifyOrbitalNode(node);
    node.orbitalRing = ring;
    node.orbitalShape = shape;
    node.orbitalIdentity = identity;
    node._orbitalVal = val;

    if (ring >= 0 && ring <= 2) {
      buckets[ring].push(node);
    }
  });

  // Promote top middle-ring whales to inner ring if inner ring is sparse (< 4) and middle is populated,
  // or keep exact classification if inner already has anchors; demote excess medium nodes from middle ring if > 28
  if (buckets[1].length > 28) {
    buckets[1].sort((a, b) => b._orbitalVal - a._orbitalVal);
    const overflow = buckets[1].splice(28);
    overflow.forEach((node) => {
      if (node.type === "medium") {
        node.orbitalRing = 2;
        node.orbitalShape = "spark";
        buckets[2].push(node);
      } else {
        buckets[1].push(node);
      }
    });
  }

  const radii = computeOrbitalRadii(safeWidth, safeHeight, {
    0: buckets[0].length,
    1: buckets[1].length,
    2: buckets[2].length,
  });

  simNodes.forEach((node) => {
    node.orbitalHitRadius = computeTacticalHitRadius(
      node.orbitalRing,
      node._orbitalVal,
      maxValue,
    );
    delete node._orbitalVal;

    if (node.orbitalRing === -1) {
      node.orbitRadius = 0;
      node.x = cx;
      node.y = cy;
    }
  });

  const ringBaseAngles = {
    0: -Math.PI / 2,
    1: -Math.PI / 3,
    2: -Math.PI / 5,
  };

  [0, 1, 2].forEach((ringKey) => {
    const ringNodes = buckets[ringKey];
    if (!ringNodes.length) return;
    ringNodes.sort((a, b) => {
      const diff =
        (Number(getRenderValue(b)) || 0) - (Number(getRenderValue(a)) || 0);
      if (diff !== 0) return diff;
      return String(a.id || "").localeCompare(String(b.id || ""));
    });

    const baseAngle = ringBaseAngles[ringKey] || 0;
    ringNodes.forEach((node, idx) => {
      const subBand =
        ringKey === 2 && radii.outerRingBands > 1
          ? idx % radii.outerRingBands
          : 0;
      const targetRadius =
        ringKey === 0
          ? radii.rInner
          : ringKey === 1
            ? radii.rMid
            : radii.rOuter + subBand * 44;
      const angle = baseAngle + (idx / ringNodes.length) * Math.PI * 2;
      node.orbitRadius = targetRadius;
      node.orbitalAngle = angle;
      node.x = cx + Math.cos(angle) * targetRadius;
      node.y = cy + Math.sin(angle) * targetRadius;
    });
  });

  return radii;
}

/**
 * Traces a regular polygon path on a Canvas2D context without using circles.
 */
export function tracePolygonPath(
  context,
  x,
  y,
  radius,
  sides,
  rotationRad = -Math.PI / 2,
) {
  const safeSides = Math.max(3, Math.floor(sides));
  const safeRadius = Math.max(1, Number(radius) || 1);
  context.beginPath();
  for (let i = 0; i < safeSides; i += 1) {
    const angle = rotationRad + (i * Math.PI * 2) / safeSides;
    const px = x + Math.cos(angle) * safeRadius;
    const py = y + Math.sin(angle) * safeRadius;
    if (i === 0) {
      context.moveTo(px, py);
    } else {
      context.lineTo(px, py);
    }
  }
  context.closePath?.();
}

/**
 * Traces a crisp 4-point diamond/star glyph on a Canvas2D context.
 */
export function traceSparkPath(context, x, y, radius) {
  const outer = Math.max(2, Number(radius) || 4);
  const inner = Math.max(1, outer * 0.42);
  context.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 4;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) {
      context.moveTo(px, py);
    } else {
      context.lineTo(px, py);
    }
  }
  context.closePath?.();
}

function getEndpointId(endpoint) {
  return typeof endpoint === "object" ? endpoint?.id : endpoint;
}

function getLinkVolumeScore(link) {
  const vol = Number(link?.transactionVolume);
  if (Number.isFinite(vol) && vol > 0) return vol;
  const val = Number(link?.value);
  if (Number.isFinite(val) && val > 0) return val;
  const count = Number(link?.txCount);
  if (Number.isFinite(count) && count > 0) return count;
  return 0;
}

/**
 * Selects the top-volume links to display softly when the Orbital Radar is idle.
 */
export function selectIdleOrbitalLinks(simLinks = [], limit = 10) {
  if (!Array.isArray(simLinks) || !simLinks.length || limit <= 0) {
    return new Set();
  }

  const ranked = [...simLinks].sort((a, b) => {
    const scoreDiff = getLinkVolumeScore(b) - getLinkVolumeScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    const keyA = `${String(getEndpointId(a?.source) || "")}->${String(getEndpointId(a?.target) || "")}`;
    const keyB = `${String(getEndpointId(b?.source) || "")}->${String(getEndpointId(b?.target) || "")}`;
    return keyA.localeCompare(keyB);
  });

  return new Set(ranked.slice(0, limit));
}

function buildLabelAnchorBoxes(x, y, radius, width, height) {
  const halfW = width / 2;
  const halfH = height / 2;
  const vertGap = radius + 6;
  const horizGap = radius + 8;

  return [
    {
      left: x - halfW,
      top: y + vertGap,
      right: x + halfW,
      bottom: y + vertGap + height,
      anchorX: x,
      anchorY: y + vertGap + 6,
      textAlign: "center",
    },
    {
      left: x - halfW,
      top: y - vertGap - height,
      right: x + halfW,
      bottom: y - vertGap,
      anchorX: x,
      anchorY: y - vertGap - height + 6,
      textAlign: "center",
    },
    {
      left: x + horizGap,
      top: y - halfH,
      right: x + horizGap + width,
      bottom: y + halfH,
      anchorX: x + horizGap,
      anchorY: y - halfH + 6,
      textAlign: "left",
    },
    {
      left: x - horizGap - width,
      top: y - halfH,
      right: x - horizGap,
      bottom: y + halfH,
      anchorX: x - horizGap,
      anchorY: y - halfH + 6,
      textAlign: "right",
    },
  ];
}

function computeBoxOverlapArea(boxA, boxB, padding = 4) {
  const overlapX = Math.max(
    0,
    Math.min(boxA.right + padding, boxB.right) -
      Math.max(boxA.left - padding, boxB.left),
  );
  if (overlapX <= 0) return 0;
  const overlapY = Math.max(
    0,
    Math.min(boxA.bottom + padding, boxB.bottom) -
      Math.max(boxA.top - padding, boxB.top),
  );
  return overlapX * overlapY;
}

/**
 * Resolves non-overlapping 2D label anchor positions for Orbital Radar nodes.
 * High-priority labels (priority >= 100) are always retained; lower-priority
 * labels are shifted to free slots or skipped when all 4 cardinal slots collide.
 */
export function resolveOrbitalLabelPlacements(candidates = [], padding = 4) {
  const placed = new Map();
  if (!Array.isArray(candidates) || !candidates.length) {
    return placed;
  }

  const ordered = [...candidates].sort((a, b) => {
    const priorityDiff = (Number(b?.priority) || 0) - (Number(a?.priority) || 0);
    if (priorityDiff !== 0) return priorityDiff;
    return String(a?.id || "").localeCompare(String(b?.id || ""));
  });

  const placedBoxes = [];

  ordered.forEach((candidate) => {
    const id = String(candidate?.id || "");
    if (!id) return;
    const width = Math.max(12, Number(candidate?.width) || 40);
    const height = Math.max(12, Number(candidate?.height) || 14);
    const radius = Math.max(4, Number(candidate?.radius) || 10);
    const x = Number(candidate?.x) || 0;
    const y = Number(candidate?.y) || 0;
    const priority = Number(candidate?.priority) || 0;

    const slots = buildLabelAnchorBoxes(x, y, radius, width, height);
    let chosen = null;
    let bestOverlap = Infinity;

    for (const slot of slots) {
      let totalOverlap = 0;
      for (const existing of placedBoxes) {
        totalOverlap += computeBoxOverlapArea(slot, existing, padding);
      }
      if (totalOverlap === 0) {
        chosen = slot;
        bestOverlap = 0;
        break;
      }
      if (totalOverlap < bestOverlap) {
        bestOverlap = totalOverlap;
        chosen = slot;
      }
    }

    if (bestOverlap > 0 && priority < 100) {
      return;
    }

    if (chosen) {
      placedBoxes.push(chosen);
      placed.set(id, { id, ...chosen });
    }
  });

  return placed;
}
