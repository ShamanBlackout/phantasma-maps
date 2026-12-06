export const SKIN_METADATA = {
  dark: {
    label: "Observatory",
    tagline: "Astral cartography & brass astrolabe",
    swatches: ["#050814", "#38d9e8", "#e5b95c"],
  },
  "kcal-red": {
    label: "Nixie Lab",
    tagline: "Warm filament amber & oscilloscope",
    swatches: ["#0c0908", "#ff7a1a", "#ffd06b"],
  },
  "ghost-blue": {
    label: "Synthwave HUD",
    tagline: "Neon outrun tactical console",
    swatches: ["#080416", "#00f0ff", "#ff2e93"],
  },
  light: {
    label: "Studio Industrial",
    tagline: "Matte ceramic & signal orange",
    swatches: ["#f4f2ec", "#e84c1e", "#284b63"],
  },
};

export const HOLDER_COLOR_PALETTES = {
  dark: {
    dominant: "#ff5c8d",
    major: "#e5b95c",
    large: "#7c6cf6",
    medium: "#3d85c6",
    minor: "#466080",
  },
  "kcal-red": {
    dominant: "#ffd06b",
    major: "#ff8c24",
    large: "#d47a2c",
    medium: "#9e6b43",
    minor: "#6b5647",
  },
  "ghost-blue": {
    dominant: "#ffd166",
    major: "#ff2e93",
    large: "#9b5cff",
    medium: "#338ce8",
    minor: "#4e4a8c",
  },
  light: {
    dominant: "#e84c1e",
    major: "#d97706",
    large: "#284b63",
    medium: "#54697d",
    minor: "#8c95a0",
  },
};

export const ROLE_COLOR_PALETTES = {
  dark: {
    exchanges: "#e5b95c",
    contracts: "#9b7cff",
    hubs: "#38d9e8",
    accumulators: "#34d399",
    distributors: "#ff5c8d",
    standard: "#5b799b",
  },
  "kcal-red": {
    exchanges: "#ffd06b",
    contracts: "#ff7a1a",
    hubs: "#f59e0b",
    accumulators: "#4ade80",
    distributors: "#fb7185",
    standard: "#8d735c",
  },
  "ghost-blue": {
    exchanges: "#ffd166",
    contracts: "#b36bff",
    hubs: "#00f0ff",
    accumulators: "#2ee6a6",
    distributors: "#ff2e93",
    standard: "#6662a8",
  },
  light: {
    exchanges: "#b45309",
    contracts: "#5b21b6",
    hubs: "#0f6e8c",
    accumulators: "#0f766e",
    distributors: "#c8321b",
    standard: "#64748b",
  },
};

export const FLOW_COLOR_PALETTES = {
  dark: {
    accumulating: "#2ee6a6",
    net_inflow: "#38d9e8",
    balanced: "#e5b95c",
    distributing: "#ff5c8d",
    dormant: "#536884",
  },
  "kcal-red": {
    accumulating: "#4ade80",
    net_inflow: "#facc15",
    balanced: "#ff9a3c",
    distributing: "#fb5858",
    dormant: "#705d4e",
  },
  "ghost-blue": {
    accumulating: "#2ee6a6",
    net_inflow: "#00f0ff",
    balanced: "#ffd166",
    distributing: "#ff2e93",
    dormant: "#5b5594",
  },
  light: {
    accumulating: "#047857",
    net_inflow: "#0369a1",
    balanced: "#b45309",
    distributing: "#c81e1e",
    dormant: "#64748b",
  },
};

export const CLUSTER_COLOR_PALETTES = {
  dark: {
    cluster_0: "#38d9e8",
    cluster_1: "#e5b95c",
    cluster_2: "#9b7cff",
    cluster_3: "#34d399",
    cluster_4: "#ff5c8d",
    cluster_5: "#60a5fa",
    other_clusters: "#6f86a6",
    isolated: "#465872",
  },
  "kcal-red": {
    cluster_0: "#ffd06b",
    cluster_1: "#ff7a1a",
    cluster_2: "#4ade80",
    cluster_3: "#38bdf8",
    cluster_4: "#fb7185",
    cluster_5: "#c084fc",
    other_clusters: "#9e7d63",
    isolated: "#665244",
  },
  "ghost-blue": {
    cluster_0: "#00f0ff",
    cluster_1: "#ff2e93",
    cluster_2: "#ffd166",
    cluster_3: "#9b5cff",
    cluster_4: "#2ee6a6",
    cluster_5: "#4da3ff",
    other_clusters: "#7872b8",
    isolated: "#4d4982",
  },
  light: {
    cluster_0: "#0e7490",
    cluster_1: "#c2410c",
    cluster_2: "#5b21b6",
    cluster_3: "#047857",
    cluster_4: "#be123c",
    cluster_5: "#1d4ed8",
    other_clusters: "#5b6b7c",
    isolated: "#8c96a2",
  },
};

export const GRAPH_THEME_STYLES = {
  dark: {
    linkBase: "rgba(116, 168, 232, 0.14)",
    linkActive: "rgba(229, 185, 92, 0.82)",
    linkWidthBase: 1.1,
    linkWidthActive: 2.25,
    selectedFillOpacity: 0.9,
    fadedFillOpacity: 0.2,
    selectedStrokeWidth: 3.2,
    defaultStrokeWidth: 1.6,
    hoverGlowOpacity: 0.36,
    hoverStroke: "rgba(229, 185, 92, 0.92)",
    hoverStrokeWidth: 2,
    hoverStrokeOpacity: 0.9,
    baseGlowOpacity: 0.14,
    moverPulseColor: "#38d9e8",
    watchlistRingColor: "#e5b95c",
  },
  "kcal-red": {
    linkBase: "rgba(255, 146, 64, 0.16)",
    linkActive: "rgba(255, 200, 107, 0.88)",
    linkWidthBase: 1.15,
    linkWidthActive: 2.25,
    selectedFillOpacity: 0.9,
    fadedFillOpacity: 0.2,
    selectedStrokeWidth: 3.1,
    defaultStrokeWidth: 1.6,
    hoverGlowOpacity: 0.38,
    hoverStroke: "rgba(255, 214, 128, 0.95)",
    hoverStrokeWidth: 2.1,
    hoverStrokeOpacity: 0.92,
    baseGlowOpacity: 0.2,
    moverPulseColor: "#ff7a1a",
    watchlistRingColor: "#ffd06b",
  },
  "ghost-blue": {
    linkBase: "rgba(0, 240, 255, 0.16)",
    linkActive: "rgba(255, 46, 147, 0.88)",
    linkWidthBase: 1.05,
    linkWidthActive: 2.25,
    selectedFillOpacity: 0.9,
    fadedFillOpacity: 0.2,
    selectedStrokeWidth: 3.1,
    defaultStrokeWidth: 1.6,
    hoverGlowOpacity: 0.36,
    hoverStroke: "rgba(0, 240, 255, 0.96)",
    hoverStrokeWidth: 2.1,
    hoverStrokeOpacity: 0.94,
    baseGlowOpacity: 0.18,
    moverPulseColor: "#00f0ff",
    watchlistRingColor: "#ffd166",
  },
  light: {
    linkBase: "rgba(28, 32, 38, 0.22)",
    linkActive: "rgba(232, 76, 30, 0.88)",
    linkWidthBase: 1.4,
    linkWidthActive: 2.6,
    selectedFillOpacity: 0.92,
    fadedFillOpacity: 0.22,
    selectedStrokeWidth: 2.8,
    defaultStrokeWidth: 1.4,
    hoverGlowOpacity: 0.14,
    hoverStroke: "rgba(28, 32, 38, 0.92)",
    hoverStrokeWidth: 2.3,
    hoverStrokeOpacity: 0.95,
    baseGlowOpacity: 0.04,
    moverPulseColor: "#e84c1e",
    watchlistRingColor: "#d97706",
  },
};

export function getHolderPalette(theme) {
  return HOLDER_COLOR_PALETTES[theme] || HOLDER_COLOR_PALETTES.dark;
}

export function getLensPalette(lensMode, theme) {
  if (lensMode === "roles") {
    return ROLE_COLOR_PALETTES[theme] || ROLE_COLOR_PALETTES.dark;
  }
  if (lensMode === "flow") {
    return FLOW_COLOR_PALETTES[theme] || FLOW_COLOR_PALETTES.dark;
  }
  if (lensMode === "clusters") {
    return CLUSTER_COLOR_PALETTES[theme] || CLUSTER_COLOR_PALETTES.dark;
  }
  return getHolderPalette(theme);
}

export function getGraphThemeStyle(theme) {
  return GRAPH_THEME_STYLES[theme] || GRAPH_THEME_STYLES.dark;
}

export function getSkinMetadata(theme) {
  return SKIN_METADATA[theme] || SKIN_METADATA.dark;
}
