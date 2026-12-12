import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { select } from "d3-selection";
import "d3-transition";
import { zoom as d3Zoom, zoomIdentity } from "d3-zoom";
import {
  computeTreemapLayout,
  summarizeTreemapGroups,
} from "../graph/treemapLayout";
import { getGraphThemeStyle } from "../theme/holderPalettes";
import { useI18n } from "../i18n/I18nContext";

const TAP_MOVE_THRESHOLD_PX = 8;
const TAP_SCROLL_THRESHOLD_PX = 6;
const FIT_DURATION_MS = 200;

const CLUSTER_FILTER_META = [
  { key: "all", labelKey: "canvas.treemapFilterAll" },
  { key: "exchanges", labelKey: "canvas.treemapFilterExchanges" },
  { key: "dex_contracts", labelKey: "canvas.treemapFilterDex" },
  { key: "whales", labelKey: "canvas.treemapFilterWhales" },
  { key: "holders", labelKey: "canvas.treemapFilterHolders" },
];

const TREEMAP_GROUP_KEY_TO_I18N = {
  exchanges: "canvas.treemapGroupExchanges",
  dex_contracts: "canvas.treemapGroupDex",
  whales: "canvas.treemapGroupWhales",
  holders: "canvas.treemapGroupHolders",
};

function computeTreemapContentHeight(viewportHeight, nodeCount) {
  const safeViewport = Math.max(240, Number(viewportHeight) || 560);
  if (!Number.isFinite(nodeCount) || nodeCount <= 20) {
    return safeViewport;
  }
  return Math.min(
    1800,
    Math.max(safeViewport, Math.round(safeViewport + (nodeCount - 20) * 9)),
  );
}

const TREEMAP_THEME_CONFIG = {
  dark: {
    backdropBg: "#060914",
    groupBg: "rgba(13, 21, 44, 0.72)",
    groupBorder: "rgba(116, 168, 232, 0.24)",
    groupTitleColor: "rgba(210, 228, 250, 0.9)",
    labelColor: "#f0f7ff",
    pctColor: "rgba(216, 234, 255, 0.84)",
    arrowColor: "#38d9e8",
    arrowInboundColor: "#e5b95c",
    groups: {
      exchanges: {
        fill: "rgba(229, 185, 92, 0.16)",
        fillActive: "rgba(229, 185, 92, 0.34)",
        border: "rgba(229, 185, 92, 0.65)",
      },
      dex_contracts: {
        fill: "rgba(124, 108, 246, 0.2)",
        fillActive: "rgba(124, 108, 246, 0.38)",
        border: "rgba(155, 138, 255, 0.68)",
      },
      whales: {
        fill: "rgba(34, 211, 238, 0.16)",
        fillActive: "rgba(34, 211, 238, 0.34)",
        border: "rgba(56, 217, 232, 0.66)",
      },
      holders: {
        fill: "rgba(61, 133, 198, 0.14)",
        fillActive: "rgba(61, 133, 198, 0.32)",
        border: "rgba(96, 158, 218, 0.48)",
      },
    },
  },
  "kcal-red": {
    backdropBg: "#0c0908",
    groupBg: "rgba(24, 17, 13, 0.78)",
    groupBorder: "rgba(255, 146, 64, 0.28)",
    groupTitleColor: "#ffd89b",
    labelColor: "#fff4e0",
    pctColor: "rgba(255, 222, 168, 0.85)",
    arrowColor: "#ffd06b",
    arrowInboundColor: "#ff7a1a",
    groups: {
      exchanges: {
        fill: "rgba(255, 208, 107, 0.18)",
        fillActive: "rgba(255, 208, 107, 0.36)",
        border: "rgba(255, 208, 107, 0.72)",
      },
      dex_contracts: {
        fill: "rgba(255, 122, 26, 0.2)",
        fillActive: "rgba(255, 122, 26, 0.38)",
        border: "rgba(255, 146, 64, 0.74)",
      },
      whales: {
        fill: "rgba(212, 122, 44, 0.18)",
        fillActive: "rgba(212, 122, 44, 0.36)",
        border: "rgba(245, 166, 86, 0.68)",
      },
      holders: {
        fill: "rgba(158, 107, 67, 0.15)",
        fillActive: "rgba(158, 107, 67, 0.34)",
        border: "rgba(192, 140, 96, 0.5)",
      },
    },
  },
  "ghost-blue": {
    backdropBg: "#090418",
    groupBg: "rgba(18, 9, 42, 0.8)",
    groupBorder: "rgba(0, 240, 255, 0.28)",
    groupTitleColor: "#aef8ff",
    labelColor: "#f3f7ff",
    pctColor: "rgba(196, 246, 255, 0.84)",
    arrowColor: "#00f0ff",
    arrowInboundColor: "#ff2e93",
    groups: {
      exchanges: {
        fill: "rgba(255, 209, 102, 0.18)",
        fillActive: "rgba(255, 209, 102, 0.36)",
        border: "rgba(255, 209, 102, 0.74)",
      },
      dex_contracts: {
        fill: "rgba(255, 46, 147, 0.18)",
        fillActive: "rgba(255, 46, 147, 0.38)",
        border: "rgba(255, 92, 174, 0.74)",
      },
      whales: {
        fill: "rgba(0, 240, 255, 0.16)",
        fillActive: "rgba(0, 240, 255, 0.34)",
        border: "rgba(0, 240, 255, 0.7)",
      },
      holders: {
        fill: "rgba(155, 92, 255, 0.16)",
        fillActive: "rgba(155, 92, 255, 0.34)",
        border: "rgba(155, 92, 255, 0.54)",
      },
    },
  },
  light: {
    backdropBg: "#eceae2",
    groupBg: "rgba(255, 253, 248, 0.9)",
    groupBorder: "rgba(24, 28, 34, 0.18)",
    groupTitleColor: "#2c3340",
    labelColor: "#14171c",
    pctColor: "rgba(24, 28, 34, 0.76)",
    arrowColor: "#e84c1e",
    arrowInboundColor: "#165b72",
    groups: {
      exchanges: {
        fill: "rgba(217, 119, 6, 0.16)",
        fillActive: "rgba(217, 119, 6, 0.32)",
        border: "rgba(180, 95, 6, 0.65)",
      },
      dex_contracts: {
        fill: "rgba(232, 76, 30, 0.15)",
        fillActive: "rgba(232, 76, 30, 0.3)",
        border: "rgba(214, 62, 18, 0.64)",
      },
      whales: {
        fill: "rgba(40, 75, 99, 0.16)",
        fillActive: "rgba(40, 75, 99, 0.3)",
        border: "rgba(40, 75, 99, 0.62)",
      },
      holders: {
        fill: "rgba(110, 126, 144, 0.14)",
        fillActive: "rgba(110, 126, 144, 0.28)",
        border: "rgba(84, 100, 118, 0.45)",
      },
    },
  },
};

function getEndpointId(endpoint) {
  return typeof endpoint === "object" ? endpoint?.id : endpoint;
}

function traceRoundedRect(context, x, y, width, height, radius = 6) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  context.beginPath();
  if (typeof context.roundRect === "function") {
    context.roundRect(x, y, width, height, r);
    return;
  }
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.lineTo(x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.lineTo(x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.lineTo(x, y + height - r);
  context.lineTo(x, y + r);
  context.closePath?.();
}

function truncateText(text, maxChars) {
  const clean = String(text || "").trim();
  if (!clean || maxChars <= 0) return "";
  if (clean.length <= maxChars) return clean;
  if (maxChars <= 2) return clean.slice(0, maxChars);
  return `${clean.slice(0, maxChars - 1)}…`;
}

function drawFlowCurve(
  context,
  sx,
  sy,
  tx,
  ty,
  curvatureOffset,
  color,
  lineWidth,
  alpha,
  pulseProgress = null,
) {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  const nx = -dy / dist;
  const ny = dx / dist;
  const bend = Math.min(54, Math.max(18, dist * 0.24)) * curvatureOffset;
  const cx = mx + nx * bend;
  const cy = my + ny * bend;

  // Soft outer glow pass
  context.beginPath();
  context.moveTo(sx, sy);
  if (typeof context.quadraticCurveTo === "function") {
    context.quadraticCurveTo(cx, cy, tx, ty);
  } else {
    context.lineTo(tx, ty);
  }
  context.strokeStyle = color;
  context.lineWidth = lineWidth + 3;
  context.globalAlpha = alpha * 0.24;
  context.stroke();

  // Crisp core curve
  context.beginPath();
  context.moveTo(sx, sy);
  if (typeof context.quadraticCurveTo === "function") {
    context.quadraticCurveTo(cx, cy, tx, ty);
  } else {
    context.lineTo(tx, ty);
  }
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.globalAlpha = alpha;
  context.stroke();

  // Arrowhead chevron at target end
  const tangentX = tx - cx;
  const tangentY = ty - cy;
  const angle = Math.atan2(tangentY, tangentX);
  const headLen = 7.5;
  context.beginPath();
  context.moveTo(tx, ty);
  context.lineTo(
    tx - headLen * Math.cos(angle - Math.PI / 6),
    ty - headLen * Math.sin(angle - Math.PI / 6),
  );
  context.lineTo(
    tx - headLen * Math.cos(angle + Math.PI / 6),
    ty - headLen * Math.sin(angle + Math.PI / 6),
  );
  context.closePath?.();
  context.fillStyle = color;
  context.globalAlpha = Math.min(1, alpha + 0.1);
  context.fill();

  // Directional diamond flow pulse along active curve
  if (pulseProgress !== null && Number.isFinite(pulseProgress)) {
    const t = Math.max(0, Math.min(1, pulseProgress));
    const oneMinusT = 1 - t;
    const px = oneMinusT * oneMinusT * sx + 2 * oneMinusT * t * cx + t * t * tx;
    const py = oneMinusT * oneMinusT * sy + 2 * oneMinusT * t * cy + t * t * ty;

    context.beginPath();
    context.moveTo(px, py - 4);
    context.lineTo(px + 4, py);
    context.lineTo(px, py + 4);
    context.lineTo(px - 4, py);
    context.closePath?.();
    context.fillStyle = color;
    context.globalAlpha = Math.min(0.45, alpha * 0.45);
    context.fill();

    context.beginPath();
    context.moveTo(px, py - 2.2);
    context.lineTo(px + 2.2, py);
    context.lineTo(px, py + 2.2);
    context.lineTo(px - 2.2, py);
    context.closePath?.();
    context.fillStyle = "#ffffff";
    context.globalAlpha = Math.min(0.95, alpha);
    context.fill();
  }
}

function hexToRgba(hex, alpha) {
  const clean = String(hex || "").trim().replace("#", "");
  if (clean.length !== 6) {
    return `rgba(56, 217, 232, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return `rgba(56, 217, 232, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function MobileTreemapMap({
  nodes = [],
  links = [],
  onNodeClick,
  onNodeDoubleClick,
  onNodeHover,
  selectedNodeId,
  currentSupply,
  colorTheme = "dark",
  preserveUnconnectedNodes = false,
  labelDensityMode = "balanced",
  traceNodeIds = [],
  traceLinkKeys = [],
  tracePathHighlights = [],
  moverNodeIds = [],
  watchlistedNodeIds = [],
  mapLensMode = "tier",
  lensOverlay = null,
  activeLensFilter = "",
  isCanvasPaused = false,
  onReady,
}) {
  const { t, locale } = useI18n();
  const groupLabels = useMemo(
    () => ({
      exchanges: t(TREEMAP_GROUP_KEY_TO_I18N.exchanges),
      dex_contracts: t(TREEMAP_GROUP_KEY_TO_I18N.dex_contracts),
      whales: t(TREEMAP_GROUP_KEY_TO_I18N.whales),
      holders: t(TREEMAP_GROUP_KEY_TO_I18N.holders),
    }),
    [t],
  );
  const shellRef = useRef(null);
  const canvasRef = useRef(null);
  const transformRef = useRef(zoomIdentity);
  const zoomRef = useRef(null);
  const viewportRef = useRef({
    width: 390,
    viewportHeight: 560,
    contentHeight: 560,
    pixelRatio: 1,
  });
  const layoutRef = useRef({ groups: [], tiles: [], width: 390, height: 476 });
  const linkIndexRef = useRef(new Map());
  const redrawRef = useRef(() => {});
  const renderFrameRef = useRef(null);
  const activePointerRef = useRef(null);
  const focusedIndexRef = useRef(-1);
  const pendingFocusIdRef = useRef(null);
  const latestPropsRef = useRef({});

  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [focusedNodeId, setFocusedNodeId] = useState(null);
  const [isZoomed, setIsZoomed] = useState(false);
  const [activeCluster, setActiveCluster] = useState("all");
  const [viewportSize, setViewportSize] = useState({ width: 390, height: 560 });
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

  const groupCounts = useMemo(() => summarizeTreemapGroups(nodes), [nodes]);
  const visibleNodeCount =
    activeCluster === "all" ? nodes.length : groupCounts[activeCluster] || 0;

  useEffect(() => {
    if (activeCluster !== "all" && !groupCounts[activeCluster]) {
      setActiveCluster("all");
    }
  }, [activeCluster, groupCounts]);

  const contentHeight = computeTreemapContentHeight(
    viewportSize.height,
    visibleNodeCount,
  );

  latestPropsRef.current = {
    nodes,
    links,
    selectedNodeId,
    hoveredNodeId,
    focusedNodeId,
    preserveUnconnectedNodes,
    currentSupply,
    colorTheme,
    labelDensityMode,
    traceNodeIds,
    traceLinkKeys,
    tracePathHighlights,
    moverNodeIds,
    watchlistedNodeIds,
    mapLensMode,
    lensOverlay,
    activeLensFilter,
    groupLabels,
    locale,
    onNodeClick,
    onNodeDoubleClick,
    onNodeHover,
  };

  const scheduleRedraw = useCallback(() => {
    if (renderFrameRef.current !== null) return;
    renderFrameRef.current = window.requestAnimationFrame(() => {
      renderFrameRef.current = null;
      redrawRef.current();
    });
  }, []);

  const fitToView = useCallback(() => {
    const canvas = canvasRef.current;
    const zoom = zoomRef.current;
    if (!canvas || !zoom) return;

    shellRef.current?.scrollTo?.({ top: 0, behavior: "smooth" });
    select(canvas)
      .transition()
      .duration(FIT_DURATION_MS)
      .call(zoom.transform, zoomIdentity);
  }, []);

  const zoomBy = useCallback((factor) => {
    const canvas = canvasRef.current;
    const zoom = zoomRef.current;
    if (!canvas || !zoom) return;

    select(canvas)
      .transition()
      .duration(160)
      .call(zoom.scaleBy, factor);
  }, []);

  const focusNodeById = useCallback((nodeId) => {
    const targetId = String(nodeId || "").trim();
    const canvas = canvasRef.current;
    const shell = shellRef.current;
    const zoom = zoomRef.current;
    const { width, viewportHeight } = viewportRef.current;
    if (!targetId) return;

    const tile = layoutRef.current.tiles.find((t) => t.id === targetId);
    if (!tile) {
      if (activeCluster !== "all") {
        pendingFocusIdRef.current = targetId;
        setActiveCluster("all");
      }
      return;
    }
    if (!canvas || !zoom || !width || !viewportHeight) return;

    const currentScale = transformRef.current?.k || 1;
    if (currentScale > 1.01) {
      const targetScale = Math.max(currentScale, 1.85);
      const nextTransform = zoomIdentity
        .translate(
          width / 2 - tile.cx * targetScale,
          viewportHeight / 2 - tile.cy * targetScale,
        )
        .scale(targetScale);

      select(canvas)
        .transition()
        .duration(FIT_DURATION_MS)
        .call(zoom.transform, nextTransform);
      return;
    }

    shell?.scrollTo?.({
      top: Math.max(0, Math.round(tile.cy - viewportHeight / 2)),
      behavior: "smooth",
    });
  }, [activeCluster]);

  const handleSelectCluster = useCallback((clusterKey) => {
    setActiveCluster(clusterKey);
    transformRef.current = zoomIdentity;
    setIsZoomed(false);
    shellRef.current?.scrollTo?.({ top: 0, behavior: "auto" });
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
    const shell = shellRef.current;
    const canvas = canvasRef.current;
    if (!shell || !canvas) return undefined;

    const initialW = shell.clientWidth || canvas.clientWidth || 390;
    const initialH = shell.clientHeight || canvas.clientHeight || 560;
    setViewportSize((prev) =>
      prev.width === initialW && prev.height === initialH
        ? prev
        : { width: initialW, height: initialH },
    );

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (!width || !height) continue;

        setViewportSize((prev) =>
          Math.abs(prev.width - width) <= 1 && Math.abs(prev.height - height) <= 1
            ? prev
            : { width: Math.round(width), height: Math.round(height) },
        );
      }
    });

    observer.observe(shell);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      if (renderFrameRef.current !== null) {
        window.cancelAnimationFrame(renderFrameRef.current);
      }
    },
    [],
  );

  // Recompute treemap layout and setup scroll-safe d3 zoom whenever nodes/dimensions change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const width = viewportSize.width || canvas.clientWidth || 390;
    const visibleHeight = viewportSize.height || 560;
    const nextContentHeight = computeTreemapContentHeight(
      visibleHeight,
      visibleNodeCount,
    );
    const layoutHeight = Math.max(220, nextContentHeight - 84);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    viewportRef.current = {
      width,
      viewportHeight: visibleHeight,
      contentHeight: nextContentHeight,
      pixelRatio,
    };

    const backingWidth = Math.round(width * pixelRatio);
    const backingHeight = Math.round(nextContentHeight * pixelRatio);
    if (canvas.width !== backingWidth) canvas.width = backingWidth;
    if (canvas.height !== backingHeight) canvas.height = backingHeight;

    if (!nodes.length) {
      layoutRef.current = {
        groups: [],
        tiles: [],
        width,
        height: layoutHeight,
      };
      linkIndexRef.current = new Map();
      canvas.__treemapData = layoutRef.current;
      canvas.__simulation = null;
      redrawRef.current = () => {
        const context = canvas.getContext("2d");
        if (!context) return;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
      };
      scheduleRedraw();
      return undefined;
    }

    const layout = computeTreemapLayout({
      nodes,
      width,
      height: layoutHeight,
      currentSupply,
      activeGroup: activeCluster,
    });
    layoutRef.current = { ...layout, width, height: layoutHeight };

    const linkIndex = new Map();
    (Array.isArray(links) ? links : []).forEach((link) => {
      const sourceId = String(getEndpointId(link?.source) || "").trim();
      const targetId = String(getEndpointId(link?.target) || "").trim();
      if (!sourceId || !targetId) return;
      if (!linkIndex.has(sourceId)) linkIndex.set(sourceId, new Set());
      if (!linkIndex.has(targetId)) linkIndex.set(targetId, new Set());
      linkIndex.get(sourceId).add(targetId);
      linkIndex.get(targetId).add(sourceId);
    });
    linkIndexRef.current = linkIndex;
    canvas.__treemapData = {
      ...layoutRef.current,
      viewportHeight: visibleHeight,
      contentHeight: nextContentHeight,
      linkIndex,
    };
    canvas.__simulation = null;
    focusedIndexRef.current = -1;

    const zoomBehavior = d3Zoom()
      .scaleExtent([1, 5])
      .translateExtent([
        [0, 0],
        [width, nextContentHeight],
      ])
      .filter((event) => {
        if (event.type === "wheel") {
          return Boolean(event.ctrlKey || event.metaKey);
        }
        if (event.type === "touchstart") {
          return (
            (event.touches?.length ?? 0) >= 2 || transformRef.current.k > 1.01
          );
        }
        if (event.type === "mousedown") {
          return !event.button && transformRef.current.k > 1.01;
        }
        return !event.button;
      })
      .on("zoom", (event) => {
        transformRef.current = event.transform;
        setIsZoomed(event.transform.k > 1.01);
        scheduleRedraw();
      });
    zoomRef.current = zoomBehavior;
    select(canvas).call(zoomBehavior).on("dblclick.zoom", null);

    const drawTreemap = () => {
      const context = canvas.getContext("2d");
      if (!context) return;

      const {
        width: vw,
        contentHeight: ch,
        pixelRatio: dpr,
      } = viewportRef.current;
      if (!vw || !ch) return;

      const props = latestPropsRef.current;
      const themeCfg =
        TREEMAP_THEME_CONFIG[props.colorTheme] || TREEMAP_THEME_CONFIG.dark;
      const graphThemeStyle = getGraphThemeStyle(props.colorTheme);

      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(
        0,
        0,
        canvas.width || vw * dpr,
        canvas.height || ch * dpr,
      );

      // Base background across full scrollable height
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.fillStyle = themeCfg.backdropBg;
      context.globalAlpha = 1;
      context.fillRect?.(0, 0, vw, ch);

      const transform = transformRef.current;
      context.setTransform(
        dpr * transform.k,
        0,
        0,
        dpr * transform.k,
        dpr * transform.x,
        dpr * transform.y,
      );

      const activeNodeId =
        props.selectedNodeId || props.hoveredNodeId || props.focusedNodeId;
      const connectedNodeIds = new Set(activeNodeId ? [activeNodeId] : []);
      if (activeNodeId) {
        (linkIndexRef.current.get(activeNodeId) || []).forEach((id) =>
          connectedNodeIds.add(id),
        );
      }

      const traceNodeSet = new Set(
        (Array.isArray(props.traceNodeIds) ? props.traceNodeIds : []).map((id) =>
          String(id || "").trim(),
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
          const nid = String(id || "").trim();
          if (nid && !traceNodeColorMap.has(nid)) {
            traceNodeColorMap.set(nid, color);
          }
        });
        (Array.isArray(item?.linkKeys) ? item.linkKeys : []).forEach((key) => {
          const nkey = String(key || "").trim();
          if (nkey && !traceLinkColorMap.has(nkey)) {
            traceLinkColorMap.set(nkey, color);
          }
        });
      });

      const hasTrace =
        traceNodeSet.size > 0 ||
        traceLinkSet.size > 0 ||
        traceNodeColorMap.size > 0 ||
        traceLinkColorMap.size > 0;
      const moverSet = new Set(
        (Array.isArray(props.moverNodeIds) ? props.moverNodeIds : []).map(
          (id) => String(id || "").trim(),
        ),
      );
      const watchlistedSet = new Set(
        (Array.isArray(props.watchlistedNodeIds)
          ? props.watchlistedNodeIds
          : []
        ).map((id) => String(id || "").trim()),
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

      // 1. Cluster containers
      layoutRef.current.groups.forEach((group) => {
        if (group.width < 12 || group.height < 12) return;
        traceRoundedRect(
          context,
          group.x0,
          group.y0,
          group.width,
          group.height,
          8,
        );
        context.fillStyle = themeCfg.groupBg;
        context.globalAlpha = 1;
        context.fill();

        context.strokeStyle = themeCfg.groupBorder;
        context.lineWidth = 1;
        context.stroke();

        if (group.width > 56) {
          const shareText = `${group.sharePct.toFixed(1)}%`;
          const maxChars = Math.max(4, Math.floor((group.width - 44) / 6));
          const resolvedTitle =
            props.groupLabels?.[group.key] || group.title;
          const title = truncateText(resolvedTitle, maxChars);
          context.fillStyle = themeCfg.groupTitleColor;
          context.font =
            "700 9.5px Inter, system-ui, -apple-system, sans-serif";
          context.textAlign = "left";
          context.textBaseline = "middle";
          context.fillText(title, group.x0 + 8, group.y0 + 11);

          if (group.width > 110) {
            context.textAlign = "right";
            context.fillStyle = themeCfg.pctColor;
            context.fillText(shareText, group.x1 - 8, group.y0 + 11);
          }
        }
      });

      // 2. Wallet tiles
      const tileById = new Map();
      layoutRef.current.tiles.forEach((tile) => {
        tileById.set(tile.id, tile);
        if (tile.width < 3 || tile.height < 3) return;

        const groupPalette =
          themeCfg.groups[tile.groupKey] || themeCfg.groups.holders;
        const isActive = tile.id === activeNodeId;
        const isConnected = connectedNodeIds.has(tile.id);
        const traceColor = traceNodeColorMap.get(tile.id);
        const isTraced = traceNodeSet.has(tile.id) || Boolean(traceColor);
        const isSearchRoot = Boolean(tile.node?.isSearchRoot);
        const isMover = moverSet.has(tile.id);
        const isWatchlisted = watchlistedSet.has(tile.id);

        let tileAlpha = 1;
        if (hasTrace && !isTraced) {
          tileAlpha = 0.34;
        } else if (activeNodeId && !isConnected) {
          tileAlpha = 0.38;
        }

        const nodeLensEntry = lensOverlay?.nodeBucketMap?.get(tile.id) || null;
        const matchesLensSpotlight =
          !hasLensSpotlight || nodeLensEntry?.bucketKey === activeLensFilter;
        if (hasLensSpotlight && !hasTrace && !matchesLensSpotlight) {
          tileAlpha = Math.min(tileAlpha, 0.22);
        }

        const useLensHeatmapTint =
          !hasTrace && effectiveLensMode !== "tier" && Boolean(nodeLensEntry?.color);
        const isLightTheme = props.colorTheme === "light";
        const tileFill = useLensHeatmapTint
          ? isActive || isSearchRoot || (isConnected && activeNodeId)
            ? hexToRgba(nodeLensEntry.color, isLightTheme ? 0.36 : 0.44)
            : hexToRgba(nodeLensEntry.color, isLightTheme ? 0.2 : 0.24)
          : isActive || isSearchRoot
            ? groupPalette.fillActive
            : isConnected && activeNodeId
              ? groupPalette.fillActive
              : groupPalette.fill;
        const lensBorder = useLensHeatmapTint
          ? hexToRgba(nodeLensEntry.color, isLightTheme ? 0.72 : 0.78)
          : groupPalette.border;

        traceRoundedRect(context, tile.x0, tile.y0, tile.width, tile.height, 5);
        context.fillStyle = tileFill;
        context.globalAlpha = tileAlpha;
        context.fill();

        const strokeColor = traceColor
          ? traceColor
          : isActive
            ? themeCfg.arrowColor
            : isSearchRoot
              ? "#ffe08a"
              : isWatchlisted
                ? graphThemeStyle.watchlistRingColor || "#f4b441"
                : isMover
                  ? graphThemeStyle.moverPulseColor || themeCfg.arrowColor
                  : lensBorder;
        context.strokeStyle = strokeColor;
        context.lineWidth = isActive || isSearchRoot ? 2.1 : isTraced ? 1.8 : 1;
        context.globalAlpha = tileAlpha;
        context.stroke();

        // Tile typography
        const showLabels = props.labelDensityMode !== "minimal" || isActive;
        if (
          showLabels &&
          tile.width >= 34 &&
          tile.height >= 20
        ) {
          const shareText = `${tile.sharePct.toFixed(tile.sharePct >= 10 ? 1 : 2)}%`;
          const showTitle = tile.width >= 54 && tile.height >= 34;
          const fontSize = Math.max(
            9,
            Math.min(13, Math.floor(Math.min(tile.width / 7.5, tile.height / 3.4))),
          );

          context.save?.();
          if (typeof context.clip === "function") {
            traceRoundedRect(
              context,
              tile.x0 + 3,
              tile.y0 + 2,
              Math.max(1, tile.width - 6),
              Math.max(1, tile.height - 4),
              3,
            );
            context.clip();
          }

          context.globalAlpha = Math.min(1, tileAlpha + 0.12);
          context.textAlign = "center";
          context.textBaseline = "middle";

          if (showTitle) {
            const maxChars = Math.max(4, Math.floor((tile.width - 10) / (fontSize * 0.56)));
            const label = truncateText(
              tile.identity?.primaryName || tile.node?.label || tile.id,
              maxChars,
            );
            context.fillStyle = themeCfg.labelColor;
            context.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
            context.fillText(label, tile.cx, tile.cy - fontSize * 0.55);

            context.fillStyle = themeCfg.pctColor;
            context.font = `500 ${Math.max(8.5, fontSize - 1.5)}px Inter, system-ui, sans-serif`;
            context.fillText(shareText, tile.cx, tile.cy + fontSize * 0.68);
          } else {
            context.fillStyle = themeCfg.labelColor;
            context.font = `600 ${Math.max(8.5, fontSize - 1)}px Inter, system-ui, sans-serif`;
            context.fillText(shareText, tile.cx, tile.cy);
          }
          context.restore?.();
        }
      });

      // 3. Transfer Flow Arc Overlay
      const flowLinks = [];
      (Array.isArray(props.links) ? props.links : []).forEach((link) => {
        const sourceId = String(getEndpointId(link?.source) || "").trim();
        const targetId = String(getEndpointId(link?.target) || "").trim();
        const sourceTile = tileById.get(sourceId);
        const targetTile = tileById.get(targetId);
        if (!sourceTile || !targetTile || sourceId === targetId) return;

        const key = `${sourceId}->${targetId}`;
        const traceColor = traceLinkColorMap.get(key);
        const isTraced = traceLinkSet.has(key) || Boolean(traceColor);
        const isConnected =
          Boolean(activeNodeId) &&
          (sourceId === activeNodeId || targetId === activeNodeId);
        const isSearchRootLink =
          Boolean(sourceTile.node?.isSearchRoot) ||
          Boolean(targetTile.node?.isSearchRoot);

        if (hasTrace) {
          if (isTraced) {
            flowLinks.push({
              link,
              sourceTile,
              targetTile,
              color: traceColor || themeCfg.arrowColor,
              width: 2.2,
              alpha: 0.94,
            });
          }
          return;
        }

        if (activeNodeId || isSearchRootLink) {
          if (isConnected || isSearchRootLink) {
            const isOutbound = sourceId === (activeNodeId || sourceId);
            flowLinks.push({
              link,
              sourceTile,
              targetTile,
              color:
                sourceId === activeNodeId
                  ? themeCfg.arrowColor
                  : themeCfg.arrowInboundColor,
              width: isOutbound ? 2 : 1.7,
              alpha: 0.9,
              isActiveFlow: true,
            });
          }
        }
      });

      // If no selection/trace/connections active, draw up to 4 subtle top-volume hub flows so flow intent is visible
      if (!activeNodeId && !hasTrace && !flowLinks.length && Array.isArray(props.links)) {
        [...props.links]
          .sort(
            (a, b) =>
              (Number(b?.transactionVolume) || 0) -
              (Number(a?.transactionVolume) || 0),
          )
          .slice(0, 4)
          .forEach((link) => {
            const sourceId = String(getEndpointId(link?.source) || "").trim();
            const targetId = String(getEndpointId(link?.target) || "").trim();
            const sourceTile = tileById.get(sourceId);
            const targetTile = tileById.get(targetId);
            if (!sourceTile || !targetTile || sourceId === targetId) return;
            flowLinks.push({
              link,
              sourceTile,
              targetTile,
              color: themeCfg.arrowColor,
              width: 1.4,
              alpha: 0.36,
              isActiveFlow: false,
            });
          });
      }

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const nowMs = performance.now();

      flowLinks.slice(0, 24).forEach((entry, idx) => {
        const directionSign = idx % 2 === 0 ? 1 : -1;
        const shouldPulse =
          !prefersReducedMotion &&
          (hasTrace || (Boolean(activeNodeId) && entry.isActiveFlow));
        const pulseProgress = shouldPulse
          ? (nowMs / 1500 + idx * 0.21) % 1
          : null;
        drawFlowCurve(
          context,
          entry.sourceTile.cx,
          entry.sourceTile.cy,
          entry.targetTile.cx,
          entry.targetTile.cy,
          directionSign,
          entry.color,
          entry.width,
          entry.alpha,
          pulseProgress,
        );
      });

      context.globalAlpha = 1;
    };

    redrawRef.current = drawTreemap;
    drawTreemap();

    if (pendingFocusIdRef.current) {
      const pendingId = pendingFocusIdRef.current;
      pendingFocusIdRef.current = null;
      const pendingTile = layout.tiles.find((t) => t.id === pendingId);
      if (pendingTile) {
        shellRef.current?.scrollTo?.({
          top: Math.max(0, Math.round(pendingTile.cy - visibleHeight / 2)),
          behavior: "smooth",
        });
      }
    }

    return () => {
      redrawRef.current = () => {};
      select(canvas).on(".zoom", null).interrupt();
    };
  }, [
    activeCluster,
    colorTheme,
    currentSupply,
    links,
    nodes,
    scheduleRedraw,
    viewportSize,
    visibleNodeCount,
  ]);

  useEffect(() => {
    scheduleRedraw();
  }, [
    colorTheme,
    currentSupply,
    focusedNodeId,
    hoveredNodeId,
    labelDensityMode,
    moverNodeIds,
    mapLensMode,
    lensOverlay,
    activeLensFilter,
    preserveUnconnectedNodes,
    scheduleRedraw,
    selectedNodeId,
    traceLinkKeys,
    traceNodeIds,
    tracePathHighlights,
    watchlistedNodeIds,
    groupLabels,
    locale,
  ]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hasActiveFlow =
      Boolean(selectedNodeId || hoveredNodeId || focusedNodeId) ||
      (Array.isArray(traceLinkKeys) && traceLinkKeys.length > 0) ||
      (Array.isArray(tracePathHighlights) && tracePathHighlights.length > 0);
    if (prefersReducedMotion || !hasActiveFlow || isCanvasPaused || isDocumentHidden) {
      return undefined;
    }

    const FRAME_INTERVAL_MS = 33;
    let lastTickMs = 0;
    let rafId = null;
    const tickFlowPulse = (now) => {
      const timestamp = Number.isFinite(now) ? now : performance.now();
      if (timestamp - lastTickMs >= FRAME_INTERVAL_MS) {
        lastTickMs = timestamp;
        scheduleRedraw();
      }
      rafId = window.requestAnimationFrame(tickFlowPulse);
    };
    rafId = window.requestAnimationFrame(tickFlowPulse);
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
    const pointer = event.touches?.[0] || event.changedTouches?.[0] || event;
    return [pointer.clientX - rect.left, pointer.clientY - rect.top];
  }

  function getTileAtPointer(event) {
    const point = getPointerPosition(event);
    if (!point) return null;
    const [x, y] = transformRef.current.invert(point);
    const tiles = layoutRef.current.tiles || [];
    for (let i = tiles.length - 1; i >= 0; i -= 1) {
      const t = tiles[i];
      if (x >= t.x0 && x <= t.x1 && y >= t.y0 && y <= t.y1) {
        return t;
      }
    }
    return null;
  }

  function handlePointerDown(event) {
    if (event.button !== 0 && event.pointerType !== "touch") return;
    const pointer = event.touches?.[0] || event;
    activePointerRef.current = {
      pointerId: event.pointerId ?? 0,
      startClientX: pointer.clientX ?? 0,
      startClientY: pointer.clientY ?? 0,
      startScrollTop: shellRef.current?.scrollTop ?? 0,
    };
  }

  function handlePointerMove(event) {
    if (event.pointerType === "touch") return;
    const tile = getTileAtPointer(event);
    const nextId = tile?.id ?? null;
    setHoveredNodeId((prev) => (prev === nextId ? prev : nextId));
    latestPropsRef.current?.onNodeHover?.(tile?.node || null);
    if (canvasRef.current) {
      canvasRef.current.style.cursor = tile ? "pointer" : "default";
    }
    scheduleRedraw();
  }

  function handlePointerUp(event) {
    const active = activePointerRef.current;
    activePointerRef.current = null;
    if (!active) return;

    const pointer = event.changedTouches?.[0] || event;
    const dist = Math.hypot(
      (pointer.clientX ?? 0) - active.startClientX,
      (pointer.clientY ?? 0) - active.startClientY,
    );
    const scrollDelta = Math.abs(
      (shellRef.current?.scrollTop ?? 0) - active.startScrollTop,
    );
    if (dist > TAP_MOVE_THRESHOLD_PX || scrollDelta > TAP_SCROLL_THRESHOLD_PX) {
      return;
    }

    const tile = getTileAtPointer(event);
    if (tile) {
      latestPropsRef.current?.onNodeClick?.(tile.node);
    } else {
      latestPropsRef.current?.onNodeClick?.(null);
      setHoveredNodeId(null);
      latestPropsRef.current?.onNodeHover?.(null);
    }
  }

  function handleDoubleClick(event) {
    const tile = getTileAtPointer(event);
    if (!tile) return;
    event.preventDefault();
    event.stopPropagation();
    latestPropsRef.current?.onNodeDoubleClick?.(tile.node);
  }

  function handleKeyDown(event) {
    const tiles = layoutRef.current.tiles || [];
    if (!tiles.length) return;

    if (event.key === "Escape") {
      focusedIndexRef.current = -1;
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
      const focusedTile = tiles[focusedIndexRef.current];
      if (focusedTile) {
        latestPropsRef.current?.onNodeClick?.(focusedTile.node);
      }
      return;
    }

    const direction =
      event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
    focusedIndexRef.current =
      focusedIndexRef.current < 0
        ? direction > 0
          ? 0
          : tiles.length - 1
        : (focusedIndexRef.current + direction + tiles.length) % tiles.length;
    const tile = tiles[focusedIndexRef.current];
    setFocusedNodeId(tile.id);
    setHoveredNodeId(null);
    latestPropsRef.current?.onNodeHover?.(tile.node);
    scheduleRedraw();
  }

  return (
    <div className="mobile-treemap-root">
      <div
        className="mobile-treemap-filter-bar"
        role="group"
        aria-label={t("canvas.treemapAria")}
      >
        {CLUSTER_FILTER_META.map(({ key, labelKey }) => {
          const count = groupCounts[key] || 0;
          if (key !== "all" && count === 0) return null;
          const isActive = activeCluster === key;
          return (
            <button
              key={key}
              type="button"
              className={`mobile-treemap-filter-pill ${isActive ? "is-active" : ""}`}
              aria-pressed={isActive}
              onClick={() => handleSelectCluster(key)}
            >
              <span>{t(labelKey)}</span>
              <span className="mobile-treemap-filter-count">{count}</span>
            </button>
          );
        })}
      </div>
      <div ref={shellRef} className="bubble-map-shell mobile-treemap-shell">
        <canvas
          ref={canvasRef}
          className="bubble-map-canvas mobile-treemap-canvas"
          role="application"
          aria-label={t("canvas.treemapAria")}
          tabIndex={0}
          style={{
            height: `${contentHeight}px`,
            touchAction: isZoomed ? "none" : "pan-y pinch-zoom",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            activePointerRef.current = null;
          }}
          onPointerLeave={(event) => {
            if (event.pointerType !== "touch") {
              setHoveredNodeId(null);
              latestPropsRef.current?.onNodeHover?.(null);
              scheduleRedraw();
            }
          }}
          onDoubleClick={handleDoubleClick}
          onKeyDown={handleKeyDown}
        />
      </div>
    </div>
  );
}

export default React.memo(MobileTreemapMap);
