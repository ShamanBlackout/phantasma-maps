import React, { useCallback, useEffect, useRef, useState } from "react";
import { max, min } from "d3-array";
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceRadial,
  forceSimulation,
  forceX,
  forceY,
} from "d3-force";
import { select } from "d3-selection";
import "d3-transition";
import { zoom as d3Zoom, zoomIdentity } from "d3-zoom";
import { getGraphThemeStyle, getHolderPalette } from "../theme/holderPalettes";
import { resolveWalletIdentity } from "../lib/walletLabels";
import {
  getLayoutPrewarmTicks,
  PREWARM_ALPHA_MIN,
  PREWARM_START_ALPHA,
} from "../graph/layout";
import {
  assignOrbitalTargets,
  classifyOrbitalNode,
  resolveOrbitalLabelPlacements,
  selectIdleOrbitalLinks,
  tracePolygonPath,
  traceSparkPath,
} from "../graph/orbitalLayout";
import { useI18n } from "../i18n/I18nContext";
import { resolveLensBucketLabel } from "../i18n/lensLabels";
const LazyMobileTreemapMap = React.lazy(() => import("./MobileTreemapMap"));

const PAN_HINT_THRESHOLD = 20;
const BOUNDS_UPDATE_EVERY = 5;
const FIT_DURATION_MS = 220;
const RESIZE_REFIT_IDLE_MS = 1800;
const GRAPH_REVEAL_LINK_DELAY_MS = 90;
const GRAPH_REVEAL_NODE_DELAY_MS = 130;
const GRAPH_REVEAL_ITEM_STAGGER_MS = 14;
const GRAPH_REVEAL_LINK_DURATION_MS = 240;
const GRAPH_REVEAL_NODE_DURATION_MS = 260;
const GRAPH_REVEAL_LABEL_DURATION_MS = 180;
const PATH_LAYOUT_MIN_STEP = 96;
const PATH_LAYOUT_MAX_STEP = 210;
const PATH_LAYOUT_MIN_LANE_SPACING = 22;
const PATH_LAYOUT_MAX_LANE_SPACING = 62;
const PATH_LAYOUT_VERTICAL_PADDING = 30;

function easeCubicOut(progress) {
  return 1 - (1 - progress) ** 3;
}

function computeFitTransform(bounds, width, height, padding = 48) {
  if (!bounds || !width || !height) return zoomIdentity;
  const boundsWidth = bounds.maxX - bounds.minX + padding * 2;
  const boundsHeight = bounds.maxY - bounds.minY + padding * 2;
  if (
    !Number.isFinite(boundsWidth) ||
    !Number.isFinite(boundsHeight) ||
    boundsWidth <= 0 ||
    boundsHeight <= 0
  ) {
    return zoomIdentity;
  }
  const scale = Math.min(width / boundsWidth, height / boundsHeight, 1);
  const translateX = (width - scale * (bounds.minX + bounds.maxX)) / 2;
  const translateY = (height - scale * (bounds.minY + bounds.maxY)) / 2;
  return zoomIdentity.translate(translateX, translateY).scale(scale);
}

function formatCompactBalance(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "0";
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function getEndpointId(endpoint) {
  return typeof endpoint === "object" ? endpoint?.id : endpoint;
}

function traceNodeShape(context, node, radius) {
  const shape = node?.orbitalShape || "hex";
  if (shape === "diamond") {
    tracePolygonPath(context, node.x, node.y, radius, 4, 0);
    return;
  }
  if (shape === "octagon") {
    tracePolygonPath(context, node.x, node.y, radius, 8, Math.PI / 8);
    return;
  }
  if (shape === "spark") {
    traceSparkPath(context, node.x, node.y, radius);
    return;
  }
  tracePolygonPath(context, node.x, node.y, radius, 6, -Math.PI / 2);
}

/**
 * Draws a subtle skin-specific screen-space backdrop behind the orbital radar
 * using only standard 2D path/circle primitives.
 */
function drawSkinBackdrop(
  context,
  viewportWidth,
  viewportHeight,
  pixelRatio,
  colorTheme,
) {
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  const cx = viewportWidth / 2;
  const cy = viewportHeight / 2;

  if (colorTheme === "kcal-red") {
    const step = 48;
    context.strokeStyle = "rgba(255, 146, 64, 0.065)";
    context.lineWidth = 1;
    context.globalAlpha = 1;
    for (let x = cx % step; x < viewportWidth; x += step) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, viewportHeight);
      context.stroke();
    }
    for (let y = cy % step; y < viewportHeight; y += step) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(viewportWidth, y);
      context.stroke();
    }
    return;
  }

  if (colorTheme === "ghost-blue") {
    const step = 56;
    context.strokeStyle = "rgba(0, 240, 255, 0.05)";
    context.lineWidth = 1;
    context.globalAlpha = 1;
    for (let x = cx % step; x < viewportWidth; x += step) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, viewportHeight);
      context.stroke();
    }
    for (let y = cy % step; y < viewportHeight; y += step) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(viewportWidth, y);
      context.stroke();
    }
    return;
  }

  if (colorTheme === "light") {
    const step = 32;
    context.fillStyle = "rgba(24, 28, 34, 0.12)";
    context.globalAlpha = 1;
    for (let x = 16; x < viewportWidth; x += step) {
      for (let y = 16; y < viewportHeight; y += step) {
        context.beginPath();
        context.arc(x, y, 0.85, 0, Math.PI * 2);
        context.fill();
      }
    }
    return;
  }

  // Observatory / Dark Radar stars
  context.fillStyle = "rgba(216, 232, 255, 0.15)";
  context.globalAlpha = 1;
  for (let i = 0; i < 28; i += 1) {
    const sx = (((i * 197 + 43) % 997) / 997) * viewportWidth;
    const sy = (((i * 313 + 71) % 991) / 991) * viewportHeight;
    context.beginPath();
    context.arc(sx, sy, i % 4 === 0 ? 1.2 : 0.8, 0, Math.PI * 2);
    context.fill();
  }
}

/**
 * Draws the concentric world-space orbital radar rings, compass ticks, meridian crosshairs,
 * and central Token Core diamond emblem.
 */
function drawOrbitalRadarGrid(
  context,
  cx,
  cy,
  radii,
  colorTheme,
  tokenSymbol,
  hasCenterNode,
  canvasLabels,
) {
  if (!radii) return;
  const isLight = colorTheme === "light";
  const ringStroke =
    colorTheme === "kcal-red"
      ? "rgba(255, 146, 64, 0.2)"
      : colorTheme === "ghost-blue"
        ? "rgba(0, 240, 255, 0.18)"
        : isLight
          ? "rgba(40, 75, 99, 0.18)"
          : "rgba(56, 217, 232, 0.18)";
  const accentRingStroke =
    colorTheme === "kcal-red"
      ? "rgba(255, 208, 107, 0.28)"
      : colorTheme === "ghost-blue"
        ? "rgba(255, 46, 147, 0.24)"
        : isLight
          ? "rgba(232, 76, 30, 0.22)"
          : "rgba(124, 108, 246, 0.25)";
  const coreAccent =
    colorTheme === "kcal-red"
      ? "#ff8c24"
      : colorTheme === "ghost-blue"
        ? "#00f0ff"
        : isLight
          ? "#e84c1e"
          : "#38d9e8";

  // Meridian crosshairs
  const crossLen = radii.compassRadius + 18;
  context.beginPath();
  context.moveTo(cx - crossLen, cy);
  context.lineTo(cx + crossLen, cy);
  context.moveTo(cx, cy - crossLen);
  context.lineTo(cx, cy + crossLen);
  context.strokeStyle = ringStroke;
  context.lineWidth = 1;
  context.globalAlpha = 0.65;
  context.stroke();

  // Concentric orbital rings
  const ringList = [radii.rInner, radii.rMid, radii.rOuter];
  for (let band = 1; band < (radii.outerRingBands || 1); band += 1) {
    ringList.push(radii.rOuter + band * 44);
  }

  ringList.forEach((radius, idx) => {
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.strokeStyle = idx === 0 ? accentRingStroke : ringStroke;
    context.lineWidth = idx === 0 ? 1.35 : 1;
    context.globalAlpha = idx === 0 ? 0.9 : 0.72;
    if (idx >= 1) {
      context.setLineDash?.([4, 6]);
    }
    context.stroke();
    context.setLineDash?.([]);
  });

  // Outer compass degree ring + radial ticks every 10deg
  const compassR = radii.compassRadius;
  context.beginPath();
  context.arc(cx, cy, compassR, 0, Math.PI * 2);
  context.strokeStyle = ringStroke;
  context.lineWidth = 1;
  context.globalAlpha = 0.52;
  context.stroke();

  context.beginPath();
  for (let deg = 0; deg < 360; deg += 10) {
    const rad = (deg * Math.PI) / 180;
    const isCardinal = deg % 90 === 0;
    const isMajor = deg % 30 === 0;
    const tickLen = isCardinal ? 12 : isMajor ? 7 : 3.5;
    context.moveTo(cx + Math.cos(rad) * compassR, cy + Math.sin(rad) * compassR);
    context.lineTo(
      cx + Math.cos(rad) * (compassR - tickLen),
      cy + Math.sin(rad) * (compassR - tickLen),
    );
  }
  context.strokeStyle = ringStroke;
  context.lineWidth = 1;
  context.globalAlpha = 0.68;
  context.stroke();

  // Cardinal degree readouts (0deg, 90deg, 180deg, 270deg)
  context.fillStyle = isLight ? "rgba(24,28,34,0.48)" : "rgba(182, 212, 245, 0.45)";
  context.font = "600 9.5px Inter, system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.globalAlpha = 0.85;
  context.fillText("0°", cx + compassR + 14, cy);
  context.fillText("90°", cx, cy + compassR + 12);
  context.fillText("180°", cx - compassR - 18, cy);
  context.fillText("270°", cx, cy - compassR - 12);

  // Subtle concentric ring tier annotations along upper-right quadrant
  const tierAngle = -Math.PI / 4;
  const tierCos = Math.cos(tierAngle);
  const tierSin = Math.sin(tierAngle);
  const tierTags = [
    { label: canvasLabels?.entities || "ENTITIES", radius: radii.rInner },
    { label: canvasLabels?.whales || "WHALES", radius: radii.rMid },
    { label: canvasLabels?.holders || "HOLDERS", radius: radii.rOuter },
  ];
  context.fillStyle = isLight
    ? "rgba(24, 28, 34, 0.36)"
    : "rgba(182, 212, 245, 0.34)";
  context.font = "700 8px Inter, system-ui, sans-serif";
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.globalAlpha = 0.82;
  tierTags.forEach(({ label, radius }) => {
    context.fillText(
      label,
      cx + tierCos * (radius + 6),
      cy + tierSin * (radius + 6),
    );
  });

  // Central Token Core Diamond Emblem (when no searchRoot occupies center)
  if (!hasCenterNode) {
    tracePolygonPath(context, cx, cy, 34, 4, 0);
    context.fillStyle = coreAccent;
    context.globalAlpha = isLight ? 0.08 : 0.1;
    context.fill();

    tracePolygonPath(context, cx, cy, 24, 4, 0);
    context.fillStyle = isLight ? "rgba(250, 249, 245, 0.9)" : "rgba(10, 16, 36, 0.88)";
    context.globalAlpha = 0.92;
    context.fill();
    context.strokeStyle = coreAccent;
    context.lineWidth = 1.6;
    context.globalAlpha = 0.88;
    context.stroke();

    tracePolygonPath(context, cx, cy, 14, 4, 0);
    context.strokeStyle = coreAccent;
    context.lineWidth = 1;
    context.globalAlpha = 0.45;
    context.stroke();

    context.fillStyle = isLight ? "#14171c" : "#e8f6ff";
    context.font = "700 9px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.globalAlpha = 0.92;
    context.fillText(`${String(tokenSymbol || "SOUL").slice(0, 6)}`, cx, cy - 2);
    context.fillStyle = coreAccent;
    context.font = "600 7.5px Inter, system-ui, sans-serif";
    context.fillText(canvasLabels?.core || "CORE", cx, cy + 8);
  }

  context.globalAlpha = 1;
}

function drawOrbitalArrowhead(context, tipX, tipY, angle, strokeColor, alpha) {
  const headLen = 6.5;
  context.beginPath();
  context.moveTo(tipX, tipY);
  context.lineTo(
    tipX - headLen * Math.cos(angle - Math.PI / 6),
    tipY - headLen * Math.sin(angle - Math.PI / 6),
  );
  context.lineTo(
    tipX - headLen * Math.cos(angle + Math.PI / 6),
    tipY - headLen * Math.sin(angle + Math.PI / 6),
  );
  context.closePath?.();
  context.fillStyle = strokeColor;
  context.globalAlpha = Math.min(1, alpha + 0.08);
  context.fill();
}

function drawOrbitalLinkArc(
  context,
  link,
  centerX,
  centerY,
  isPathLayout,
  strokeColor,
  lineWidth,
  alpha,
  showArrow,
  pulseProgress = null,
  hasOpposingLink = false,
) {
  const sx = link.source.x;
  const sy = link.source.y;
  const tx = link.target.x;
  const ty = link.target.y;
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;

  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;

  let ctrlX = mx;
  let ctrlY;
  if (isPathLayout) {
    ctrlY = my - Math.min(36, Math.abs(dx) * 0.14);
  } else {
    // Curve gently toward/around radar center for clean orbital sweeps
    const vx = centerX - mx;
    const vy = centerY - my;
    const vLen = Math.hypot(vx, vy) || 1;
    const pull = Math.min(52, dist * 0.2);
    ctrlX = mx + (vx / vLen) * pull;
    ctrlY = my + (vy / vLen) * pull;
  }

  // Separate opposing edges (A->B and B->A) laterally so both arcs and arrows stay legible.
  if (hasOpposingLink) {
    const bowOffset = Math.min(26, Math.max(12, dist * 0.12));
    ctrlX += (-dy / dist) * bowOffset;
    ctrlY += (dx / dist) * bowOffset;
  }

  context.beginPath();
  context.moveTo(sx, sy);
  if (typeof context.quadraticCurveTo === "function") {
    context.quadraticCurveTo(ctrlX, ctrlY, tx, ty);
  } else {
    context.lineTo(tx, ty);
  }
  context.strokeStyle = strokeColor;
  context.lineWidth = lineWidth;
  context.globalAlpha = alpha;
  context.stroke();

  if (showArrow) {
    const targetAngle = Math.atan2(ty - ctrlY, tx - ctrlX);
    const targetOffset = (link.target.orbitalHitRadius || 10) + 4;
    drawOrbitalArrowhead(
      context,
      tx - Math.cos(targetAngle) * targetOffset,
      ty - Math.sin(targetAngle) * targetOffset,
      targetAngle,
      strokeColor,
      alpha,
    );

    if (link.bidirectional) {
      const sourceAngle = Math.atan2(sy - ctrlY, sx - ctrlX);
      const sourceOffset = (link.source.orbitalHitRadius || 10) + 4;
      drawOrbitalArrowhead(
        context,
        sx - Math.cos(sourceAngle) * sourceOffset,
        sy - Math.sin(sourceAngle) * sourceOffset,
        sourceAngle,
        strokeColor,
        alpha,
      );
    }
  }

  // Directional glowing pulse dot traveling from source -> target along quadratic Bezier
  if (pulseProgress !== null && Number.isFinite(pulseProgress)) {
    const t = Math.max(0, Math.min(1, pulseProgress));
    const oneMinusT = 1 - t;
    const px = oneMinusT * oneMinusT * sx + 2 * oneMinusT * t * ctrlX + t * t * tx;
    const py = oneMinusT * oneMinusT * sy + 2 * oneMinusT * t * ctrlY + t * t * ty;

    tracePolygonPath(context, px, py, 4.8, 4, 0);
    context.fillStyle = strokeColor;
    context.globalAlpha = Math.min(0.42, alpha * 0.45);
    context.fill();

    tracePolygonPath(context, px, py, 2.5, 4, 0);
    context.fillStyle = "#ffffff";
    context.globalAlpha = Math.min(0.95, alpha);
    context.fill();
  }
}

function DesktopOrbitalRadarMap({
  nodes,
  links,
  onNodeClick,
  onNodeDoubleClick,
  onNodeHover,
  selectedNodeId,
  currentSupply,
  colorTheme,
  preserveUnconnectedNodes = false,
  physicsMode = "balanced",
  layoutMode = "organic",
  labelDensityMode = "balanced",
  traceNodeIds = [],
  traceLinkKeys = [],
  tracePathHighlights = [],
  moverNodeIds = [],
  watchlistedNodeIds = [],
  mapLensMode = "tier",
  lensOverlay = null,
  activeLensFilter = "",
  isTraceOverlayActive = false,
  isCanvasPaused = false,
  tokenSymbol = "SOUL",
  canvasLabels: canvasLabelsProp,
  onReady,
}) {
  const { t, locale } = useI18n();
  const canvasLabels = canvasLabelsProp || {
    core: t("canvas.core"),
    entities: t("canvas.entities"),
    whales: t("canvas.whales"),
    holders: t("canvas.holders"),
  };
  const holderPalette = getHolderPalette(colorTheme);
  const graphThemeStyle = getGraphThemeStyle(colorTheme);
  const {
    selectedFillOpacity,
    fadedFillOpacity,
    selectedStrokeWidth,
    defaultStrokeWidth,
    linkActive,
    linkBase,
    linkWidthActive,
    linkWidthBase,
  } = graphThemeStyle;
  const labelColor = colorTheme === "light" ? "#14171c" : "#eef6ff";
  const pctColor =
    colorTheme === "light" ? "rgba(20,23,28,0.72)" : "rgba(196,220,248,0.78)";
  const interiorBg =
    colorTheme === "light" ? "rgba(250, 249, 245, 0.9)" : "rgba(9, 14, 32, 0.84)";

  const canvasRef = useRef(null);
  const boundsRef = useRef(null);
  const transformRef = useRef(zoomIdentity);
  const viewportRef = useRef({ width: 0, height: 0, pixelRatio: 1 });
  const zoomRef = useRef(null);
  const redrawRef = useRef(() => {});
  const renderFrameRef = useRef(null);
  const panHintFrameRef = useRef(null);
  const resizeFitFrameRef = useRef(null);
  const hasMeasuredResizeRef = useRef(false);
  const pendingBoundsRef = useRef(null);
  const lastManualViewportChangeAtRef = useRef(0);
  const lastTouchedIdRef = useRef(null);
  const activePointerRef = useRef(null);
  const focusedNodeIndexRef = useRef(-1);
  const latestPropsRef = useRef(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [focusedNodeId, setFocusedNodeId] = useState(null);
  const [hoverHud, setHoverHud] = useState(null);
  const [graphRenderCycle, setGraphRenderCycle] = useState(0);
  const [panHints, setPanHints] = useState({
    left: false,
    right: false,
    up: false,
    down: false,
  });
  const [isDocumentHidden, setIsDocumentHidden] = useState(() =>
    typeof document !== "undefined" ? document.hidden : false,
  );

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const handleVisibilityChange = () => {
      setIsDocumentHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  latestPropsRef.current = {
    selectedNodeId,
    hoveredNodeId,
    focusedNodeId,
    preserveUnconnectedNodes,
    traceNodeIds,
    traceLinkKeys,
    tracePathHighlights,
    moverNodeIds,
    watchlistedNodeIds,
    mapLensMode,
    lensOverlay,
    activeLensFilter,
    isTraceOverlayActive,
    currentSupply,
    tokenSymbol,
    canvasLabels,
    locale,
    t,
    onNodeClick,
    onNodeDoubleClick,
    onNodeHover,
  };

  const updatePanHints = useCallback((nextBounds = boundsRef.current) => {
    const transform = transformRef.current;
    const { width, height } = viewportRef.current;

    if (!nextBounds || !width || !height) {
      setPanHints({ left: false, right: false, up: false, down: false });
      return;
    }

    const visibleLeft = (0 - transform.x) / transform.k;
    const visibleRight = (width - transform.x) / transform.k;
    const visibleTop = (0 - transform.y) / transform.k;
    const visibleBottom = (height - transform.y) / transform.k;
    const nextHints = {
      left: nextBounds.minX < visibleLeft - PAN_HINT_THRESHOLD,
      right: nextBounds.maxX > visibleRight + PAN_HINT_THRESHOLD,
      up: nextBounds.minY < visibleTop - PAN_HINT_THRESHOLD,
      down: nextBounds.maxY > visibleBottom + PAN_HINT_THRESHOLD,
    };

    setPanHints((current) =>
      current.left === nextHints.left &&
      current.right === nextHints.right &&
      current.up === nextHints.up &&
      current.down === nextHints.down
        ? current
        : nextHints,
    );
  }, []);

  const schedulePanHintUpdate = useCallback(
    (nextBounds = boundsRef.current) => {
      pendingBoundsRef.current = nextBounds;
      if (panHintFrameRef.current !== null) return;
      panHintFrameRef.current = window.requestAnimationFrame(() => {
        panHintFrameRef.current = null;
        updatePanHints(pendingBoundsRef.current);
      });
    },
    [updatePanHints],
  );

  const syncHoverHud = useCallback((targetId) => {
    const props = latestPropsRef.current;
    const activeHoverId = targetId ?? props?.hoveredNodeId;
    if (!activeHoverId || activeHoverId === props?.selectedNodeId) {
      setHoverHud((prev) => (prev === null ? prev : null));
      return;
    }

    const canvas = canvasRef.current;
    const graphData = canvas?.__graphData;
    const { width, height } = viewportRef.current;
    if (!graphData || !width || !height) {
      setHoverHud((prev) => (prev === null ? prev : null));
      return;
    }

    const node = graphData.nodeById?.get(activeHoverId);
    if (!node || !Number.isFinite(node.x) || !Number.isFinite(node.y)) {
      setHoverHud((prev) => (prev === null ? prev : null));
      return;
    }

    const [sx, sy] = transformRef.current.apply([node.x, node.y]);
    const hitR = node.orbitalHitRadius || 12;
    const cardW = 216;
    const cardH = 68;
    const preferLeft = sx + hitR + 14 + cardW > width - 10;
    const rawX = preferLeft ? sx - hitR - 14 - cardW : sx + hitR + 14;
    const clampedX = Math.max(10, Math.min(width - cardW - 10, rawX));
    const clampedY = Math.max(10, Math.min(height - cardH - 10, sy - cardH / 2));

    const identity = node.orbitalIdentity || resolveWalletIdentity(node);
    const label =
      identity?.primaryName || String(node.label || node.shortAddr || node.id);
    const val = Number(node.value);
    const supply = Number(props?.currentSupply);
    const sharePct =
      Number.isFinite(supply) && supply > 0
        ? ((Number.isFinite(val) ? val : 0) / supply) * 100
        : Number.isFinite(Number(node.pct))
          ? Number(node.pct)
          : 0;
    const linkStats = graphData.linkStatsByNode?.get(node.id) || {
      inbound: 0,
      outbound: 0,
      total: 0,
    };
    const isLensBadgeActive =
      !props?.isTraceOverlayActive &&
      props?.mapLensMode &&
      props.mapLensMode !== "tier";
    const lensEntry = isLensBadgeActive
      ? props?.lensOverlay?.nodeBucketMap?.get(node.id) || null
      : null;
    const localizedLensLabel = lensEntry
      ? resolveLensBucketLabel(
          props.mapLensMode,
          lensEntry.key,
          lensEntry.label,
          props?.t,
        )
      : "";
    const lensTag = lensEntry
      ? lensEntry.reason && props.mapLensMode === "flow"
        ? `${lensEntry.shortLabel} · ${lensEntry.reason}`
        : localizedLensLabel
      : "";

    const nextHud = {
      id: node.id,
      label,
      shareText: `${sharePct.toFixed(sharePct >= 10 ? 1 : 2)}%`,
      balanceText: `${formatCompactBalance(val)} ${props?.tokenSymbol || "SOUL"}`,
      flowCount: linkStats.total,
      inboundCount: linkStats.inbound,
      outboundCount: linkStats.outbound,
      lensTag,
      x: Math.round(clampedX),
      y: Math.round(clampedY),
    };

    setHoverHud((prev) =>
      prev &&
      prev.id === nextHud.id &&
      Math.abs(prev.x - nextHud.x) <= 1 &&
      Math.abs(prev.y - nextHud.y) <= 1 &&
      prev.shareText === nextHud.shareText &&
      prev.flowCount === nextHud.flowCount &&
      prev.lensTag === nextHud.lensTag
        ? prev
        : nextHud,
    );
  }, []);

  const scheduleRedraw = useCallback(() => {
    if (renderFrameRef.current !== null) return;
    renderFrameRef.current = window.requestAnimationFrame(() => {
      renderFrameRef.current = null;
      redrawRef.current();
    });
  }, []);

  const fitToView = useCallback((options = {}) => {
    const canvas = canvasRef.current;
    const bounds = boundsRef.current;
    const zoom = zoomRef.current;
    if (!canvas || !bounds || !zoom) return;

    let { width, height, pixelRatio } = viewportRef.current;
    if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      const livePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      if (
        width !== canvas.clientWidth ||
        height !== canvas.clientHeight ||
        pixelRatio !== livePixelRatio
      ) {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        pixelRatio = livePixelRatio;
        viewportRef.current = { width, height, pixelRatio };
      }
      const backingWidth = Math.round(width * pixelRatio);
      const backingHeight = Math.round(height * pixelRatio);
      if (canvas.width !== backingWidth) canvas.width = backingWidth;
      if (canvas.height !== backingHeight) canvas.height = backingHeight;
    }
    if (!width || !height) return;

    const fitTransform = computeFitTransform(bounds, width, height);
    if (options?.immediate) {
      select(canvas).interrupt().call(zoom.transform, fitTransform);
      return;
    }

    select(canvas)
      .transition()
      .duration(FIT_DURATION_MS)
      .call(zoom.transform, fitTransform);
  }, []);

  const zoomBy = useCallback((factor) => {
    const canvas = canvasRef.current;
    const zoom = zoomRef.current;
    if (!canvas || !zoom) return;

    lastManualViewportChangeAtRef.current = Date.now();
    select(canvas)
      .transition()
      .duration(160)
      .call(zoom.scaleBy, factor);
  }, []);

  const focusNodeById = useCallback((nodeId) => {
    const targetId = String(nodeId || "").trim();
    const canvas = canvasRef.current;
    const zoom = zoomRef.current;
    const graphData = canvas?.__graphData;
    const { width, height } = viewportRef.current;
    if (!targetId || !canvas || !zoom || !graphData || !width || !height) {
      return;
    }

    const targetNode = graphData.nodes.find((item) => item.id === targetId);
    if (
      !targetNode ||
      !Number.isFinite(targetNode.x) ||
      !Number.isFinite(targetNode.y)
    ) {
      return;
    }

    lastManualViewportChangeAtRef.current = Date.now();
    const currentScale = transformRef.current?.k || 1;
    const targetScale = Math.max(currentScale, 1.35);
    const nextTransform = zoomIdentity
      .translate(
        width / 2 - targetNode.x * targetScale,
        height / 2 - targetNode.y * targetScale,
      )
      .scale(targetScale);

    select(canvas)
      .transition()
      .duration(FIT_DURATION_MS)
      .call(zoom.transform, nextTransform);
  }, []);

  const fitToViewRef = useRef(fitToView);
  fitToViewRef.current = fitToView;
  const zoomByRef = useRef(zoomBy);
  zoomByRef.current = zoomBy;
  const focusNodeByIdRef = useRef(focusNodeById);
  focusNodeByIdRef.current = focusNodeById;
  useEffect(() => {
    if (!onReady) return undefined;
    onReady({
      fitToView: () => fitToViewRef.current(),
      zoomIn: () => zoomByRef.current(1.32),
      zoomOut: () => zoomByRef.current(1 / 1.32),
      focusNodeById: (id) => focusNodeByIdRef.current(id),
      getCanvas: () => canvasRef.current,
    });
    return () => onReady(null);
  }, [onReady]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (!width || !height) continue;

        const isFirstMeasurement = !hasMeasuredResizeRef.current;
        hasMeasuredResizeRef.current = true;
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const backingWidth = Math.round(width * pixelRatio);
        const backingHeight = Math.round(height * pixelRatio);
        const didViewportChange =
          viewportRef.current.width !== width ||
          viewportRef.current.height !== height;

        viewportRef.current = { width, height, pixelRatio };
        if (canvas.width !== backingWidth) canvas.width = backingWidth;
        if (canvas.height !== backingHeight) canvas.height = backingHeight;
        scheduleRedraw();
        schedulePanHintUpdate();

        if (!didViewportChange && !isFirstMeasurement) continue;

        if (resizeFitFrameRef.current !== null) {
          window.cancelAnimationFrame(resizeFitFrameRef.current);
        }

        resizeFitFrameRef.current = window.requestAnimationFrame(() => {
          resizeFitFrameRef.current = null;
          if (
            !isFirstMeasurement &&
            Date.now() - lastManualViewportChangeAtRef.current <
              RESIZE_REFIT_IDLE_MS
          ) {
            return;
          }
          fitToViewRef.current({ immediate: isFirstMeasurement });
        });
      }
    });

    observer.observe(canvas);
    return () => {
      observer.disconnect();
      if (resizeFitFrameRef.current !== null) {
        window.cancelAnimationFrame(resizeFitFrameRef.current);
        resizeFitFrameRef.current = null;
      }
    };
  }, [schedulePanHintUpdate, scheduleRedraw]);

  useEffect(
    () => () => {
      if (renderFrameRef.current !== null) {
        window.cancelAnimationFrame(renderFrameRef.current);
      }
      if (panHintFrameRef.current !== null) {
        window.cancelAnimationFrame(panHintFrameRef.current);
      }
      if (resizeFitFrameRef.current !== null) {
        window.cancelAnimationFrame(resizeFitFrameRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const resetHover = () => {
      setHoveredNodeId(null);
      setFocusedNodeId(null);
      syncHoverHud(null);
      latestPropsRef.current?.onNodeHover?.(null);
    };

    if (!nodes.length) {
      boundsRef.current = null;
      transformRef.current = zoomIdentity;
      canvas.__graphData = null;
      redrawRef.current = () => {
        const context = canvas.getContext("2d");
        if (!context) return;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
      };
      resetHover();
      scheduleRedraw();
      setPanHints({ left: false, right: false, up: false, down: false });
      return undefined;
    }

    focusedNodeIndexRef.current = -1;
    setFocusedNodeId(null);
    setGraphRenderCycle((cycle) => cycle + 1);

    const width = canvas.clientWidth || 900;
    const height = canvas.clientHeight || 650;
    const centerX = width / 2;
    const centerY = height / 2;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    viewportRef.current = {
      ...viewportRef.current,
      width,
      height,
      pixelRatio,
    };
    const backingWidth = Math.round(width * pixelRatio);
    const backingHeight = Math.round(height * pixelRatio);
    if (canvas.width !== backingWidth) canvas.width = backingWidth;
    if (canvas.height !== backingHeight) canvas.height = backingHeight;
    transformRef.current = zoomIdentity;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas 2D rendering context is unavailable.");
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const getRenderValue = (node) =>
      Number.isFinite(Number(node.visualValue))
        ? Number(node.visualValue)
        : Number(node.value) || 0;
    const simNodes = nodes.map((node) => ({ ...node }));
    const nodeIndex = new Map(simNodes.map((node) => [node.id, node]));
    const simLinks = links
      .filter(
        (link) =>
          nodeIndex.has(getEndpointId(link.source)) &&
          nodeIndex.has(getEndpointId(link.target)),
      )
      .map((link) => ({
        ...link,
        source: getEndpointId(link.source),
        target: getEndpointId(link.target),
      }));
    const isPathLayout =
      layoutMode === "path" &&
      simNodes.every((node) => Number.isFinite(Number(node.tracePathIndex)));
    let pathStep = 0;

    // Assign orbital geometry & shapes (and keep shapes for path mode)
    const orbitalRadii = assignOrbitalTargets(
      simNodes,
      width,
      height,
      getRenderValue,
    );
    const hasSearchRootCenter = simNodes.some((node) => Boolean(node.isSearchRoot));

    if (isPathLayout) {
      const maxPathIndex =
        max(simNodes, (node) => Number(node.tracePathIndex) || 0) || 1;
      const horizontalPadding = Math.max(56, width * 0.06);
      pathStep = Math.max(
        PATH_LAYOUT_MIN_STEP,
        Math.min(
          Math.max(
            PATH_LAYOUT_MIN_STEP,
            Math.min(PATH_LAYOUT_MAX_STEP, width * 0.2),
          ),
          Math.max(1, width - horizontalPadding * 2) / maxPathIndex,
        ),
      );
      const routeStartX = (width - pathStep * maxPathIndex) / 2;
      const laneValues = simNodes
        .map((node) => Number(node.tracePathLane))
        .filter(Number.isFinite);
      const minLane = laneValues.length ? Math.min(...laneValues) : 0;
      const maxLane = laneValues.length ? Math.max(...laneValues) : 0;
      const laneMidpoint = minLane + (maxLane - minLane) / 2;
      const laneSpan = Math.max(1, maxLane - minLane + 1);
      const laneSpacing = Math.max(
        PATH_LAYOUT_MIN_LANE_SPACING,
        Math.min(
          PATH_LAYOUT_MAX_LANE_SPACING,
          Math.max(1, height - PATH_LAYOUT_VERTICAL_PADDING * 2) /
            Math.max(1, laneSpan - 1),
        ),
      );

      simNodes.forEach((node) => {
        const laneCandidates = Array.isArray(node.tracePathLanes)
          ? node.tracePathLanes.map(Number).filter(Number.isFinite)
          : [];
        const laneAnchor = laneCandidates.length
          ? laneCandidates.reduce((sum, lane) => sum + lane, 0) /
            laneCandidates.length
          : Number(node.tracePathLane) || 0;
        const pathIndex = Number(node.tracePathIndex) || 0;
        const { shape } = classifyOrbitalNode(node);
        node.orbitalShape = shape;
        node.orbitalHitRadius = Math.max(
          11,
          Math.min(20, node.orbitalHitRadius || 14),
        );
        node.desiredX = routeStartX + pathIndex * pathStep;
        node.desiredY =
          pathIndex === 0 || pathIndex === maxPathIndex
            ? height / 2
            : height / 2 + (laneAnchor - laneMidpoint) * laneSpacing;
        node.x = node.desiredX;
        node.y = node.desiredY;
      });
    }

    const revealOrderById = new Map(
      [...simNodes]
        .sort((left, right) => getRenderValue(right) - getRenderValue(left))
        .map((node, index) => [node.id, index]),
    );
    const resolvedAlphaDecay = physicsMode === "detailed" ? 0.032 : 0.04;
    const resolvedPrewarmTicks = getLayoutPrewarmTicks(resolvedAlphaDecay);
    const chargeStrength = isPathLayout
      ? -12
      : physicsMode === "fast"
        ? -26
        : physicsMode === "detailed"
          ? -44
          : -34;
    const linkStrength = isPathLayout
      ? 0.95
      : physicsMode === "fast"
        ? 0.06
        : physicsMode === "detailed"
          ? 0.14
          : 0.1;
    const collisionIterations = physicsMode === "detailed" ? 2 : 1;

    const simulation = forceSimulation(simNodes)
      .alpha(PREWARM_START_ALPHA)
      .alphaDecay(resolvedAlphaDecay)
      .alphaMin(PREWARM_ALPHA_MIN)
      .force(
        "link",
        forceLink(simLinks)
          .id((node) => node.id)
          .distance((link) =>
            isPathLayout
              ? Math.max(54, pathStep * 0.8)
              : Math.max(
                  48,
                  Math.abs((link.source.orbitRadius || 0) - (link.target.orbitRadius || 0)) +
                    44,
                ),
          )
          .strength(linkStrength),
      )
      .force(
        "charge",
        forceManyBody()
          .strength((node) =>
            isPathLayout
              ? -(node.orbitalHitRadius || 10) * 0.5
              : chargeStrength - (node.orbitalRing === 0 ? 32 : 0),
          ),
      )
      .force(
        "radial",
        isPathLayout
          ? null
          : forceRadial(
              (node) => node.orbitRadius ?? orbitalRadii.rOuter,
              centerX,
              centerY,
            )
              .strength((node) => (node.isSearchRoot ? 1 : 0.88)),
      )
      .force(
        "x",
        isPathLayout
          ? forceX((node) => node.desiredX ?? centerX).strength(0.9)
          : null,
      )
      .force(
        "y",
        isPathLayout
          ? forceY((node) => node.desiredY ?? centerY).strength(0.78)
          : null,
      )
      .force(
        "collision",
        forceCollide()
          .radius(
            (node) =>
              (node.orbitalHitRadius || 8) +
              (node.orbitalRing === 0 ? 18 : node.orbitalRing === 1 ? 10 : 5),
          )
          .strength(0.85)
          .iterations(collisionIterations),
      );

    simulation.stop();
    for (let tick = 0; tick < resolvedPrewarmTicks; tick += 1) {
      simulation.tick();
    }

    const linkIndex = new Map();
    const linkStatsByNode = new Map();
    const idleTopLinks = selectIdleOrbitalLinks(simLinks, 10);
    simLinks.forEach((link) => {
      const sourceId = link.source.id;
      const targetId = link.target.id;
      if (!linkIndex.has(sourceId)) linkIndex.set(sourceId, new Set());
      if (!linkIndex.has(targetId)) linkIndex.set(targetId, new Set());
      linkIndex.get(sourceId).add(targetId);
      linkIndex.get(targetId).add(sourceId);

      if (!linkStatsByNode.has(sourceId)) {
        linkStatsByNode.set(sourceId, { inbound: 0, outbound: 0, total: 0 });
      }
      if (!linkStatsByNode.has(targetId)) {
        linkStatsByNode.set(targetId, { inbound: 0, outbound: 0, total: 0 });
      }
      linkStatsByNode.get(sourceId).outbound += 1;
      linkStatsByNode.get(sourceId).total += 1;
      linkStatsByNode.get(targetId).inbound += 1;
      linkStatsByNode.get(targetId).total += 1;
    });
    canvas.__simulation = simulation;
    canvas.__graphData = {
      nodes: simNodes,
      nodeById: nodeIndex,
      linkIndex,
      linkStatsByNode,
      radiusScale: (node) => Math.max(8, node?.orbitalHitRadius || 10),
    };

    const graphStartedAt = performance.now();
    const defaultGlowOpacity = graphThemeStyle.baseGlowOpacity ?? 0.14;

    const getRevealProgress = (startAt, duration, now) =>
      prefersReducedMotion
        ? 1
        : easeCubicOut(Math.max(0, Math.min(1, (now - startAt) / duration)));

    const drawGraph = () => {
      const { width: viewportWidth, height: viewportHeight, pixelRatio } =
        viewportRef.current;
      if (!viewportWidth || !viewportHeight) return;

      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(
        0,
        0,
        canvas.width || viewportWidth * pixelRatio,
        canvas.height || viewportHeight * pixelRatio,
      );

      drawSkinBackdrop(
        context,
        viewportWidth,
        viewportHeight,
        pixelRatio,
        colorTheme,
      );

      const transform = transformRef.current;
      context.setTransform(
        pixelRatio * transform.k,
        0,
        0,
        pixelRatio * transform.k,
        pixelRatio * transform.x,
        pixelRatio * transform.y,
      );

      const props = latestPropsRef.current;

      // World-space concentric radar rings & compass markings
      if (!isPathLayout) {
        drawOrbitalRadarGrid(
          context,
          centerX,
          centerY,
          orbitalRadii,
          colorTheme,
          props.tokenSymbol,
          hasSearchRootCenter,
          props.canvasLabels,
        );
      }

      const activeNodeId =
        props.selectedNodeId || props.hoveredNodeId || props.focusedNodeId;
      const isHoverMode = !props.selectedNodeId && Boolean(activeNodeId);
      const shouldHideUnrelatedNodes =
        Boolean(props.selectedNodeId) && !props.preserveUnconnectedNodes;
      const connectedNodeIds = new Set(activeNodeId ? [activeNodeId] : []);
      if (activeNodeId) {
        (linkIndex.get(activeNodeId) || []).forEach((nodeId) =>
          connectedNodeIds.add(nodeId),
        );
      }

      const traceNodeSet = new Set(
        (Array.isArray(props.traceNodeIds) ? props.traceNodeIds : []).map(
          (id) => String(id || "").trim(),
        ),
      );
      const traceLinkSet = new Set(
        (Array.isArray(props.traceLinkKeys) ? props.traceLinkKeys : []).map(
          (key) => String(key || "").trim(),
        ),
      );
      const traceNodeColorMap = new Map();
      const traceLinkColorMap = new Map();
      (Array.isArray(props.tracePathHighlights)
        ? props.tracePathHighlights
        : []
      ).forEach((item) => {
        const color = String(item?.color || "").trim();
        if (!color) return;
        (Array.isArray(item?.nodeIds) ? item.nodeIds : []).forEach((id) => {
          const normalizedId = String(id || "").trim();
          if (normalizedId && !traceNodeColorMap.has(normalizedId)) {
            traceNodeColorMap.set(normalizedId, color);
          }
        });
        (Array.isArray(item?.linkKeys) ? item.linkKeys : []).forEach((key) => {
          const normalizedKey = String(key || "").trim();
          if (normalizedKey && !traceLinkColorMap.has(normalizedKey)) {
            traceLinkColorMap.set(normalizedKey, color);
          }
        });
      });
      const hasTrace =
        traceNodeSet.size > 0 ||
        traceLinkSet.size > 0 ||
        traceNodeColorMap.size > 0 ||
        traceLinkColorMap.size > 0;
      const moverNodeSet = new Set(
        (Array.isArray(props.moverNodeIds) ? props.moverNodeIds : []).map(
          (id) => String(id || "").trim(),
        ),
      );
      const watchlistedNodeSet = new Set(
        (Array.isArray(props.watchlistedNodeIds)
          ? props.watchlistedNodeIds
          : []
        ).map((id) => String(id || "").trim()),
      );
      const isIdleRadar = !activeNodeId && !hasTrace;
      const pulsePhase =
        prefersReducedMotion || isIdleRadar
          ? 0.5
          : (Math.sin(performance.now() / 420) + 1) / 2;

      const nowMs = performance.now();
      const directedLinkKeySet = new Set(
        simLinks.map((item) => `${item.source.id}->${item.target.id}`),
      );
      const effectiveLensMode = hasTrace
        ? "tier"
        : String(props.mapLensMode || "tier");
      const lensOverlay = !hasTrace ? props.lensOverlay : null;
      const activeLensFilter = !hasTrace
        ? String(props.activeLensFilter || "").trim()
        : "";
      const hasLensSpotlight = Boolean(
        activeLensFilter && lensOverlay?.bucketByKey?.has(activeLensFilter),
      );
      const activeClusterKey =
        effectiveLensMode === "clusters"
          ? hasLensSpotlight && activeLensFilter.startsWith("cluster_")
            ? activeLensFilter
            : activeNodeId
              ? lensOverlay?.clusterByNodeId?.get(activeNodeId) || ""
              : ""
          : "";

      // 0. Subtle cluster constellation halos behind links/nodes in Transfer Clusters mode
      if (activeClusterKey) {
        const clusterMembers = simNodes.filter(
          (node) =>
            lensOverlay?.clusterByNodeId?.get(String(node.id || "").trim()) ===
            activeClusterKey,
        );
        if (clusterMembers.length >= 2) {
          const clusterColor =
            lensOverlay?.bucketByKey?.get(activeClusterKey)?.color ||
            lensOverlay?.nodeBucketMap?.get(activeNodeId)?.color ||
            linkActive;
          let sumX = 0;
          let sumY = 0;
          clusterMembers.forEach((member) => {
            sumX += member.x;
            sumY += member.y;
          });
          const centroidX = sumX / clusterMembers.length;
          const centroidY = sumY / clusterMembers.length;

          context.save?.();
          context.strokeStyle = clusterColor;
          context.lineWidth = 1;
          context.globalAlpha = 0.16;
          context.setLineDash?.([4, 4]);
          clusterMembers.forEach((member) => {
            context.beginPath();
            context.moveTo(centroidX, centroidY);
            context.lineTo(member.x, member.y);
            context.stroke();
          });
          context.setLineDash?.([]);

          clusterMembers.forEach((member) => {
            const haloRadius = (member.orbitalHitRadius || 10) + 11;
            context.beginPath();
            context.arc(member.x, member.y, haloRadius, 0, Math.PI * 2);
            context.fillStyle = clusterColor;
            context.globalAlpha = 0.09;
            context.fill();
            context.strokeStyle = clusterColor;
            context.lineWidth = 1.15;
            context.globalAlpha = 0.42;
            context.stroke();
          });
          context.restore?.();
        }
      }

      // 1. Curved luminous Bezier transfer arcs + arrowheads + directional pulses
      simLinks.forEach((link, index) => {
        const sourceId = link.source.id;
        const targetId = link.target.id;
        const connected =
          sourceId === activeNodeId || targetId === activeNodeId;
        if (shouldHideUnrelatedNodes && !connected) {
          return;
        }

        const linkKey = `${sourceId}->${targetId}`;
        const hasOpposingLink = directedLinkKeySet.has(`${targetId}->${sourceId}`);
        const traceColor = traceLinkColorMap.get(linkKey);
        const isTraced = traceLinkSet.has(linkKey) || Boolean(traceColor);
        const sourceBucket = lensOverlay?.nodeBucketMap?.get(sourceId)?.bucketKey;
        const targetBucket = lensOverlay?.nodeBucketMap?.get(targetId)?.bucketKey;
        const sourceMatchesSpotlight =
          !hasLensSpotlight || sourceBucket === activeLensFilter;
        const targetMatchesSpotlight =
          !hasLensSpotlight || targetBucket === activeLensFilter;
        const sourceCluster =
          effectiveLensMode === "clusters"
            ? lensOverlay?.clusterByNodeId?.get(sourceId) || ""
            : "";
        const targetCluster =
          effectiveLensMode === "clusters"
            ? lensOverlay?.clusterByNodeId?.get(targetId) || ""
            : "";
        const isIntraCluster = Boolean(
          sourceCluster && sourceCluster === targetCluster,
        );
        const isActiveClusterLink = Boolean(
          activeClusterKey && isIntraCluster && sourceCluster === activeClusterKey,
        );

        // When idle (no hover, selection, or active trace), keep radar clean with only top-volume arcs softly drawn
        if (
          isIdleRadar &&
          !idleTopLinks.has(link) &&
          !isActiveClusterLink &&
          !(isIntraCluster && index < 180) &&
          !(hasLensSpotlight && sourceMatchesSpotlight && targetMatchesSpotlight)
        ) {
          return;
        }

        const revealStart =
          graphStartedAt +
          GRAPH_REVEAL_LINK_DELAY_MS +
          Math.min(index, 60) * Math.max(5, GRAPH_REVEAL_ITEM_STAGGER_MS - 6);
        const reveal = getRevealProgress(
          revealStart,
          GRAPH_REVEAL_LINK_DURATION_MS,
          nowMs,
        );
        if (reveal <= 0) return;

        const intraClusterColor = isIntraCluster
          ? lensOverlay?.nodeBucketMap?.get(sourceId)?.color || linkBase
          : null;
        const strokeColor = traceColor
          ? traceColor
          : isTraced
            ? linkActive
            : isActiveClusterLink && intraClusterColor
              ? intraClusterColor
              : connected
                ? linkActive
                : isIntraCluster && intraClusterColor
                  ? intraClusterColor
                  : linkBase;
        let lineWidth = isTraced
          ? Math.max(linkWidthActive ?? 2.2, 2.5)
          : connected
            ? (linkWidthActive ?? 2.2)
            : isActiveClusterLink
              ? Math.max(linkWidthBase ?? 1.05, 1.7)
              : (linkWidthBase ?? 1.05);
        let alpha = isIdleRadar
          ? reveal * (isIntraCluster ? 0.54 : 0.45)
          : reveal * (hasTrace && !isTraced ? 0.08 : 1);
        if (isHoverMode && !connected && !isActiveClusterLink) {
          alpha *= 0.2;
        }
        if (isActiveClusterLink) {
          alpha = Math.max(alpha, reveal * 0.68);
        }
        if (hasLensSpotlight && !hasTrace) {
          if (sourceMatchesSpotlight && targetMatchesSpotlight) {
            alpha = Math.max(alpha, reveal * 0.72);
            lineWidth = Math.max(lineWidth, 1.5);
          } else if (sourceMatchesSpotlight || targetMatchesSpotlight) {
            alpha = Math.min(alpha, reveal * 0.24);
          } else {
            alpha = Math.min(alpha, reveal * 0.06);
          }
        }

        const isActiveArc = Boolean((connected && activeNodeId) || isTraced);
        const pulseProgress =
          !prefersReducedMotion && isActiveArc && !isIdleRadar
            ? ((nowMs / 1500 + index * 0.19) % 1)
            : null;

        drawOrbitalLinkArc(
          context,
          link,
          centerX,
          centerY,
          isPathLayout,
          strokeColor,
          lineWidth,
          alpha,
          !isIdleRadar && isActiveArc,
          pulseProgress,
          hasOpposingLink,
        );
      });

      const labelCandidates = [];

      // 2. Tactical geometric wallet nodes (Hex / Diamond / Octagon / Spark — zero circles)
      simNodes.forEach((node) => {
        const nodeId = String(node.id || "").trim();
        const isConnected = connectedNodeIds.has(nodeId);
        if (shouldHideUnrelatedNodes && !isConnected) return;

        const radius = node.orbitalHitRadius || 10;
        const traceColor = traceNodeColorMap.get(nodeId);
        const isTraced = traceNodeSet.has(nodeId) || Boolean(traceColor);
        const revealOrder = revealOrderById.get(node.id) ?? 0;
        const nodeRevealStart =
          graphStartedAt +
          GRAPH_REVEAL_NODE_DELAY_MS +
          Math.min(revealOrder, 50) * GRAPH_REVEAL_ITEM_STAGGER_MS;
        const nodeReveal = getRevealProgress(
          nodeRevealStart,
          GRAPH_REVEAL_NODE_DURATION_MS,
          nowMs,
        );
        if (nodeReveal <= 0) return;

        const labelReveal = getRevealProgress(
          nodeRevealStart + 36,
          GRAPH_REVEAL_LABEL_DURATION_MS,
          nowMs,
        );
        let nodeOpacity = 1;
        if (hasTrace && !isTraced) nodeOpacity = 0.24;
        if (isHoverMode && !isConnected) {
          nodeOpacity = Math.min(nodeOpacity, 0.42);
        }
        if (
          props.selectedNodeId &&
          props.preserveUnconnectedNodes &&
          !isConnected
        ) {
          nodeOpacity = 0.42;
        }

        const nodeLensEntry = lensOverlay?.nodeBucketMap?.get(nodeId) || null;
        const matchesLensSpotlight =
          !hasLensSpotlight || nodeLensEntry?.bucketKey === activeLensFilter;
        if (hasLensSpotlight && !hasTrace && !matchesLensSpotlight) {
          nodeOpacity = Math.min(nodeOpacity, 0.18);
        }

        const fillColor =
          nodeLensEntry?.color || holderPalette[node.type] || "#38d9e8";
        const displayRadius = prefersReducedMotion
          ? radius
          : radius * 0.76 + (radius - radius * 0.76) * nodeReveal;

        // Soft polygonal aura halo
        traceNodeShape(context, node, displayRadius + 7);
        context.fillStyle = fillColor;
        context.globalAlpha = nodeOpacity * nodeReveal * defaultGlowOpacity;
        context.fill();

        if (node.isSearchRoot) {
          traceNodeShape(context, node, displayRadius + 11);
          context.strokeStyle = "#ffe08a";
          context.lineWidth = 2.4;
          context.globalAlpha = nodeOpacity * nodeReveal * 0.95;
          context.stroke();
        }

        if (moverNodeSet.has(nodeId)) {
          traceNodeShape(context, node, displayRadius + 4 + pulsePhase * 4.5);
          context.strokeStyle = graphThemeStyle.moverPulseColor || "#22d3ee";
          context.lineWidth = 1.6;
          context.globalAlpha =
            nodeOpacity * nodeReveal * (0.28 + (1 - pulsePhase) * 0.42);
          context.stroke();
        }

        if (watchlistedNodeSet.has(nodeId)) {
          traceNodeShape(context, node, displayRadius + 4);
          context.strokeStyle =
            graphThemeStyle.watchlistRingColor || "#f4b441";
          context.lineWidth = 2;
          context.globalAlpha = nodeOpacity * nodeReveal * 0.92;
          context.stroke();
        }

        const active = nodeId === activeNodeId;
        const fillOpacity = activeNodeId
          ? active
            ? selectedFillOpacity
            : fadedFillOpacity
          : node.orbitalRing === 0
            ? 0.86
            : 0.74;

        // Dark tactical body fill
        traceNodeShape(context, node, displayRadius);
        context.fillStyle = interiorBg;
        context.globalAlpha = nodeOpacity * nodeReveal * fillOpacity;
        context.fill();

        // Colored tint fill
        traceNodeShape(context, node, displayRadius);
        context.fillStyle = fillColor;
        context.globalAlpha =
          nodeOpacity * nodeReveal * fillOpacity * (node.orbitalRing === 2 ? 0.72 : 0.36);
        context.fill();

        // Crisp neon border
        const strokeColor = traceColor
          ? traceColor
          : active && (props.hoveredNodeId || props.focusedNodeId)
            ? (graphThemeStyle.hoverStroke ?? "rgba(255,255,255,0.75)")
            : node.isSearchRoot
              ? "#fff3bf"
              : colorTheme === "light" && !active
                ? "rgba(28, 32, 38, 0.56)"
                : fillColor;
        const strokeWidth = active
          ? Math.max(selectedStrokeWidth, 2.4)
          : isTraced
            ? Math.max(node.isSearchRoot ? 3 : 1.5, 2.4)
            : node.isSearchRoot
              ? 2.8
              : Math.max(defaultStrokeWidth, 1.5);
        traceNodeShape(context, node, displayRadius);
        context.strokeStyle = strokeColor;
        context.lineWidth = strokeWidth;
        context.globalAlpha = nodeOpacity * nodeReveal * 0.95;
        context.stroke();

        // Inner tactical facet on inner & whale ring nodes
        if (displayRadius >= 11 && node.orbitalShape !== "spark") {
          traceNodeShape(context, node, displayRadius * 0.58);
          context.strokeStyle =
            colorTheme === "kcal-red" ? "#fff1c2" : strokeColor;
          context.lineWidth = 1;
          context.globalAlpha = nodeOpacity * nodeReveal * 0.45;
          context.stroke();
        }

        // 4-corner targeting reticle brackets on active node
        if (active) {
          const box = displayRadius + 7;
          const arm = Math.max(4, Math.min(8, box * 0.32));
          context.beginPath();
          // Top-left
          context.moveTo(node.x - box, node.y - box + arm);
          context.lineTo(node.x - box, node.y - box);
          context.lineTo(node.x - box + arm, node.y - box);
          // Top-right
          context.moveTo(node.x + box - arm, node.y - box);
          context.lineTo(node.x + box, node.y - box);
          context.lineTo(node.x + box, node.y - box + arm);
          // Bottom-right
          context.moveTo(node.x + box, node.y + box - arm);
          context.lineTo(node.x + box, node.y + box);
          context.lineTo(node.x + box - arm, node.y + box);
          // Bottom-left
          context.moveTo(node.x - box + arm, node.y + box);
          context.lineTo(node.x - box, node.y + box);
          context.lineTo(node.x - box, node.y + box - arm);
          context.strokeStyle =
            colorTheme === "kcal-red"
              ? "#ffd06b"
              : colorTheme === "light"
                ? "#e84c1e"
                : "#00f0ff";
          context.lineWidth = 1.7;
          context.globalAlpha = nodeOpacity * nodeReveal * 0.95;
          context.stroke();
        }

        // Collect external telemetry labels for collision avoidance pass
        const baseTelemetry =
          labelDensityMode === "minimal"
            ? node.orbitalRing === 0 && (node.type === "dominant" || node.type === "major")
            : labelDensityMode === "detailed"
              ? node.orbitalRing <= 1
              : node.orbitalRing === 0 ||
                (node.orbitalRing === 1 && node.type === "large");
        const showTelemetry =
          active ||
          node.isSearchRoot ||
          isTraced ||
          (hasLensSpotlight
            ? matchesLensSpotlight && (node.orbitalRing <= 1 || baseTelemetry)
            : baseTelemetry);

        if (showTelemetry && labelReveal > 0) {
          const identity =
            node.orbitalIdentity || resolveWalletIdentity(node);
          const rawLabel =
            identity?.primaryName || String(node?.label || "");
          const cleanLabel =
            rawLabel.length > 14 ? `${rawLabel.slice(0, 12)}…` : rawLabel;
          const parsedValue = Number(node?.value);
          const sharePctNum =
            Number.isFinite(props.currentSupply) && props.currentSupply > 0
              ? ((Number.isFinite(parsedValue) ? parsedValue : 0) / props.currentSupply) * 100
              : Number.isFinite(Number(node?.pct))
                ? Number(node.pct)
                : 0;
          const share = `${sharePctNum.toFixed(2)}%`;
          const showShare =
            active ||
            node.isSearchRoot ||
            node.orbitalRing <= 0 ||
            labelDensityMode === "detailed";
          const font = `${node.orbitalRing <= 0 || active ? 600 : 500} ${node.orbitalRing <= 0 ? 11 : 10}px Inter, system-ui, sans-serif`;
          context.font = font;
          const measuredTitleWidth =
            typeof context.measureText === "function"
              ? context.measureText(cleanLabel).width
              : cleanLabel.length * 6.4;
          const measuredShareWidth = showShare
            ? typeof context.measureText === "function"
              ? context.measureText(share).width
              : share.length * 5.6
            : 0;
          const basePriority =
            active || node.isSearchRoot || isTraced
              ? 120
              : node.orbitalRing === 0
                ? 50
                : node.orbitalRing === 1
                  ? 25
                  : 10;

          labelCandidates.push({
            id: nodeId,
            x: node.x,
            y: node.y,
            radius: displayRadius,
            width: Math.max(measuredTitleWidth, measuredShareWidth) + 6,
            height: showShare ? 24 : 13,
            priority: basePriority + Math.min(9.99, sharePctNum / 10),
            cleanLabel,
            share,
            showShare,
            font,
            alpha: nodeOpacity * labelReveal,
          });
        }
      });

      // 3. Render collision-free external telemetry labels above polygons
      const placedLabels = resolveOrbitalLabelPlacements(labelCandidates, 4);
      labelCandidates.forEach((candidate) => {
        const placement = placedLabels.get(candidate.id);
        if (!placement) return;

        context.textAlign = placement.textAlign;
        context.textBaseline = "middle";
        context.globalAlpha = candidate.alpha;
        context.fillStyle = labelColor;
        context.font = candidate.font;
        context.fillText(candidate.cleanLabel, placement.anchorX, placement.anchorY);

        if (candidate.showShare) {
          context.fillStyle = pctColor;
          context.font = "500 9.5px Inter, system-ui, sans-serif";
          context.fillText(
            candidate.share,
            placement.anchorX,
            placement.anchorY + 12,
          );
        }
      });
      context.globalAlpha = 1;

      if (
        !prefersReducedMotion &&
        performance.now() - graphStartedAt <
          GRAPH_REVEAL_NODE_DELAY_MS +
            50 * GRAPH_REVEAL_ITEM_STAGGER_MS +
            GRAPH_REVEAL_NODE_DURATION_MS
      ) {
        scheduleRedraw();
      }
    };
    redrawRef.current = drawGraph;

    const computeBounds = () => {
      const nodeMinX = min(
        simNodes,
        (node) => (node.x ?? centerX) - ((node.orbitalHitRadius || 10) + 34),
      );
      const nodeMaxX = max(
        simNodes,
        (node) => (node.x ?? centerX) + ((node.orbitalHitRadius || 10) + 34),
      );
      const nodeMinY = min(
        simNodes,
        (node) => (node.y ?? centerY) - ((node.orbitalHitRadius || 10) + 28),
      );
      const nodeMaxY = max(
        simNodes,
        (node) => (node.y ?? centerY) + ((node.orbitalHitRadius || 10) + 38),
      );

      if (isPathLayout) {
        return {
          minX: nodeMinX,
          maxX: nodeMaxX,
          minY: nodeMinY,
          maxY: nodeMaxY,
        };
      }

      const ringEdge = (orbitalRadii?.compassRadius || 280) + 20;
      return {
        minX: Math.min(nodeMinX, centerX - ringEdge),
        maxX: Math.max(nodeMaxX, centerX + ringEdge),
        minY: Math.min(nodeMinY, centerY - ringEdge),
        maxY: Math.max(nodeMaxY, centerY + ringEdge),
      };
    };
    boundsRef.current = computeBounds();

    let tickCount = 0;
    simulation.on("tick", () => {
      scheduleRedraw();
      tickCount += 1;
      if (tickCount % BOUNDS_UPDATE_EVERY === 0) {
        boundsRef.current = computeBounds();
        schedulePanHintUpdate(boundsRef.current);
      }
    });

    const zoomBehavior = d3Zoom()
      .scaleExtent([0.2, 8])
      .on("zoom", (event) => {
        if (event.sourceEvent) {
          lastManualViewportChangeAtRef.current = Date.now();
        }
        transformRef.current = event.transform;
        scheduleRedraw();
        schedulePanHintUpdate();
        syncHoverHud();
      });
    zoomRef.current = zoomBehavior;
    select(canvas).call(zoomBehavior).on("dblclick.zoom", null);

    if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      const initialTransform = computeFitTransform(
        boundsRef.current,
        width,
        height,
      );
      transformRef.current = initialTransform;
      select(canvas).call(zoomBehavior.transform, initialTransform);
    }

    schedulePanHintUpdate(boundsRef.current);
    drawGraph();

    simulation.alpha(0.14).restart();
    resetHover();

    return () => {
      simulation.stop();
      canvas.__simulation = null;
      redrawRef.current = () => {};
      if (renderFrameRef.current !== null) {
        window.cancelAnimationFrame(renderFrameRef.current);
        renderFrameRef.current = null;
      }
      if (panHintFrameRef.current !== null) {
        window.cancelAnimationFrame(panHintFrameRef.current);
        panHintFrameRef.current = null;
      }
      select(canvas).on(".zoom", null).interrupt();
    };
  }, [
    colorTheme,
    defaultStrokeWidth,
    fadedFillOpacity,
    graphThemeStyle,
    holderPalette,
    interiorBg,
    labelColor,
    labelDensityMode,
    layoutMode,
    linkActive,
    linkBase,
    linkWidthActive,
    linkWidthBase,
    links,
    nodes,
    pctColor,
    physicsMode,
    schedulePanHintUpdate,
    scheduleRedraw,
    selectedFillOpacity,
    selectedStrokeWidth,
    syncHoverHud,
  ]);

  useEffect(() => {
    scheduleRedraw();
    syncHoverHud();
  }, [
    selectedNodeId,
    hoveredNodeId,
    focusedNodeId,
    preserveUnconnectedNodes,
    traceNodeIds,
    traceLinkKeys,
    tracePathHighlights,
    moverNodeIds,
    watchlistedNodeIds,
    mapLensMode,
    lensOverlay,
    activeLensFilter,
    isTraceOverlayActive,
    colorTheme,
    currentSupply,
    tokenSymbol,
    locale,
    canvasLabels?.core,
    canvasLabels?.entities,
    canvasLabels?.whales,
    canvasLabels?.holders,
    scheduleRedraw,
    syncHoverHud,
  ]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hasActiveFlowPulse =
      Boolean(selectedNodeId || hoveredNodeId || focusedNodeId) ||
      (Array.isArray(traceLinkKeys) && traceLinkKeys.length > 0) ||
      (Array.isArray(tracePathHighlights) && tracePathHighlights.length > 0);
    if (
      prefersReducedMotion ||
      !hasActiveFlowPulse ||
      isCanvasPaused ||
      isDocumentHidden
    ) {
      return undefined;
    }

    const FRAME_INTERVAL_MS = 33;
    let lastTickMs = 0;
    let rafId = null;
    const tickPulse = (now) => {
      const timestamp = Number.isFinite(now) ? now : performance.now();
      if (timestamp - lastTickMs >= FRAME_INTERVAL_MS) {
        lastTickMs = timestamp;
        scheduleRedraw();
      }
      rafId = window.requestAnimationFrame(tickPulse);
    };
    rafId = window.requestAnimationFrame(tickPulse);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [
    focusedNodeId,
    hoveredNodeId,
    isCanvasPaused,
    isDocumentHidden,
    scheduleRedraw,
    selectedNodeId,
    traceLinkKeys,
    tracePathHighlights,
  ]);

  function getPointerPosition(event) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const pointer =
      event.touches?.[0] || event.changedTouches?.[0] || event;
    return [pointer.clientX - rect.left, pointer.clientY - rect.top];
  }

  function getNodeAtPointer(event) {
    const point = getPointerPosition(event);
    const transform = transformRef.current;
    if (!point) return null;
    const [x, y] = transform.invert(point);
    const canvas = canvasRef.current;
    const graphData = canvas?.__graphData;
    if (!graphData) return null;
    const selectedId = latestPropsRef.current?.selectedNodeId;
    const hideUnconnected =
      selectedId && !latestPropsRef.current?.preserveUnconnectedNodes;
    const selectableIds = hideUnconnected
      ? new Set([selectedId, ...(graphData.linkIndex.get(selectedId) || [])])
      : null;

    for (let index = graphData.nodes.length - 1; index >= 0; index -= 1) {
      const node = graphData.nodes[index];
      if (selectableIds && !selectableIds.has(node.id)) continue;
      if (Math.hypot(x - node.x, y - node.y) <= graphData.radiusScale(node)) {
        return node;
      }
    }
    return null;
  }

  function updateHover(node) {
    const nextId = node?.id ?? null;
    setHoveredNodeId((currentId) => (currentId === nextId ? currentId : nextId));
    syncHoverHud(nextId);
    latestPropsRef.current?.onNodeHover?.(node || null);
    if (canvasRef.current) {
      canvasRef.current.style.cursor = node ? "pointer" : "grab";
    }
    scheduleRedraw();
  }

  function handlePointerDown(event) {
    if (event.button !== 0 && event.pointerType !== "touch") return;
    const node = getNodeAtPointer(event);
    if (!node) return;

    event.preventDefault();
    event.stopPropagation();
    const canvas = canvasRef.current;
    const point = getPointerPosition(event);
    if (!canvas || !point) return;
    const [x, y] = transformRef.current.invert(point);
    activePointerRef.current = {
      pointerId: event.pointerId,
      node,
      startX: x,
      startY: y,
      initialX: node.x,
      initialY: node.y,
      initialFx: node.fx,
      initialFy: node.fy,
      moved: false,
      pointerType: event.pointerType,
    };
    canvas.setPointerCapture?.(event.pointerId);
    if (event.pointerType !== "touch") updateHover(node);
  }

  function handlePointerMove(event) {
    const activePointer = activePointerRef.current;
    if (activePointer?.pointerId === event.pointerId) {
      const point = getPointerPosition(event);
      if (!point) return;
      const [x, y] = transformRef.current.invert(point);
      const distance = Math.hypot(
        x - activePointer.startX,
        y - activePointer.startY,
      );
      if (distance > 2) activePointer.moved = true;
      if (activePointer.moved) {
        event.preventDefault();
        activePointer.node.fx = x;
        activePointer.node.fy = y;
        activePointer.node.x = x;
        activePointer.node.y = y;
        activePointer.node.vx = 0;
        activePointer.node.vy = 0;
        const simulation = canvasRef.current?.__simulation;
        if (simulation) simulation.alphaTarget(0.18).restart();
        scheduleRedraw();
      }
      return;
    }
    if (event.pointerType === "touch") return;
    updateHover(getNodeAtPointer(event));
  }

  function handlePointerUp(event) {
    const activePointer = activePointerRef.current;
    if (!activePointer || activePointer.pointerId !== event.pointerId) return;
    activePointerRef.current = null;
    canvasRef.current?.releasePointerCapture?.(event.pointerId);

    const simulation = canvasRef.current?.__simulation;
    if (simulation) simulation.alphaTarget(0);

    if (!activePointer.moved) {
      const node = activePointer.node;
      const isTouch =
        activePointer.pointerType === "touch" ||
        (typeof window !== "undefined" &&
          typeof window.matchMedia === "function" &&
          !window.matchMedia("(pointer: fine)").matches);
      if (isTouch) {
        if (lastTouchedIdRef.current === node.id) {
          lastTouchedIdRef.current = null;
          setHoveredNodeId(null);
          latestPropsRef.current?.onNodeHover?.(null);
          latestPropsRef.current?.onNodeClick?.(node);
        } else {
          lastTouchedIdRef.current = node.id;
          updateHover(node);
        }
      } else {
        latestPropsRef.current?.onNodeClick?.(node);
      }
    } else if (layoutMode !== "path") {
      activePointer.node.fx = null;
      activePointer.node.fy = null;
    } else {
      activePointer.node.fx = activePointer.node.x;
      activePointer.node.fy = activePointer.node.y;
    }
    scheduleRedraw();
  }

  function handlePointerCancel(event) {
    const activePointer = activePointerRef.current;
    if (!activePointer || activePointer.pointerId !== event.pointerId) return;
    activePointerRef.current = null;
    canvasRef.current?.releasePointerCapture?.(event.pointerId);
    const simulation = canvasRef.current?.__simulation;
    if (simulation) simulation.alphaTarget(0);
    if (activePointer.moved) {
      activePointer.node.x = activePointer.initialX;
      activePointer.node.y = activePointer.initialY;
      activePointer.node.fx = activePointer.initialFx ?? null;
      activePointer.node.fy = activePointer.initialFy ?? null;
    }
    scheduleRedraw();
  }

  function handleMouseDownCapture(event) {
    if (!getNodeAtPointer(event)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  function handleTouchStartCapture(event) {
    if (!getNodeAtPointer(event)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  function handleCanvasClick(event) {
    if (getNodeAtPointer(event)) return;
    lastTouchedIdRef.current = null;
    latestPropsRef.current?.onNodeClick?.(null);
    setHoveredNodeId(null);
    latestPropsRef.current?.onNodeHover?.(null);
  }

  function handleCanvasDoubleClick(event) {
    const node = getNodeAtPointer(event);
    if (!node) return;
    event.preventDefault();
    event.stopPropagation();
    latestPropsRef.current?.onNodeDoubleClick?.(node);
  }

  function handleKeyDown(event) {
    const canvas = canvasRef.current;
    const graphData = canvas?.__graphData;
    if (!graphData?.nodes.length) return;

    if (event.key === "Escape") {
      focusedNodeIndexRef.current = -1;
      setFocusedNodeId(null);
      setHoveredNodeId(null);
      latestPropsRef.current?.onNodeHover?.(null);
      latestPropsRef.current?.onNodeClick?.(null);
      scheduleRedraw();
      return;
    }
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowDown" &&
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowUp" &&
      event.key !== "Enter" &&
      event.key !== " "
    ) {
      return;
    }

    event.preventDefault();
    if (event.key === "Enter" || event.key === " ") {
      const focusedNode = graphData.nodes[focusedNodeIndexRef.current];
      if (focusedNode) latestPropsRef.current?.onNodeClick?.(focusedNode);
      return;
    }

    const direction =
      event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
    focusedNodeIndexRef.current =
      focusedNodeIndexRef.current < 0
        ? direction > 0
          ? 0
          : graphData.nodes.length - 1
        : (focusedNodeIndexRef.current + direction + graphData.nodes.length) %
          graphData.nodes.length;
    const node = graphData.nodes[focusedNodeIndexRef.current];
    setFocusedNodeId(node.id);
    setHoveredNodeId(null);
    latestPropsRef.current?.onNodeHover?.(node);
    scheduleRedraw();
  }

  return (
    <div className="bubble-map-shell orbital-radar-shell">
      <canvas
        ref={canvasRef}
        className="bubble-map-canvas orbital-radar-canvas"
        role="application"
        aria-label={t("canvas.graphAria")}
        tabIndex={0}
        onMouseDownCapture={handleMouseDownCapture}
        onTouchStartCapture={handleTouchStartCapture}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={(event) => {
          if (!activePointerRef.current && event.pointerType !== "touch") {
            updateHover(null);
          }
        }}
        onClick={handleCanvasClick}
        onDoubleClick={handleCanvasDoubleClick}
        onKeyDown={handleKeyDown}
      />
      <div
        key={graphRenderCycle}
        className="graph-render-overlay"
        aria-hidden="true"
      />
      {hoverHud ? (
        <div
          className="orbital-hover-hud"
          style={{ left: `${hoverHud.x}px`, top: `${hoverHud.y}px` }}
          role="status"
          aria-live="polite"
        >
          <div className="orbital-hover-hud-head">
            <span className="orbital-hover-hud-name">{hoverHud.label}</span>
            <span className="orbital-hover-hud-share">{hoverHud.shareText}</span>
          </div>
          <div className="orbital-hover-hud-meta">
            <span>{hoverHud.balanceText}</span>
            <span>
              {hoverHud.flowCount}{" "}
              {hoverHud.flowCount === 1 ? "flow" : "flows"}
              {hoverHud.flowCount > 0
                ? ` · ${hoverHud.inboundCount} in / ${hoverHud.outboundCount} out`
                : ""}
            </span>
          </div>
          {hoverHud.lensTag ? (
            <div className="orbital-hover-hud-lens">{hoverHud.lensTag}</div>
          ) : null}
        </div>
      ) : null}
      <div
        className={`map-pan-indicator map-pan-indicator-left ${panHints.left ? "is-visible" : ""}`}
      >
        <span>◀</span>
      </div>
      <div
        className={`map-pan-indicator map-pan-indicator-right ${panHints.right ? "is-visible" : ""}`}
      >
        <span>▶</span>
      </div>
      <div
        className={`map-pan-indicator map-pan-indicator-up ${panHints.up ? "is-visible" : ""}`}
      >
        <span>▲</span>
      </div>
      <div
        className={`map-pan-indicator map-pan-indicator-down ${panHints.down ? "is-visible" : ""}`}
      >
        <span>▼</span>
      </div>
    </div>
  );
}

function BubbleMap(props) {
  const { t } = useI18n();
  if (props.isMobileViewport) {
    return (
      <React.Suspense
        fallback={
          <div className="map-lazy-fallback" role="status" aria-live="polite">
            {t("loading.loadingMapView")}
          </div>
        }
      >
        <LazyMobileTreemapMap {...props} />
      </React.Suspense>
    );
  }
  return <DesktopOrbitalRadarMap {...props} />;
}

export default React.memo(BubbleMap);
