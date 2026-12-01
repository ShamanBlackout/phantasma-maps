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

export function getGraphThemeStyle(theme) {
  return GRAPH_THEME_STYLES[theme] || GRAPH_THEME_STYLES.dark;
}

export function getSkinMetadata(theme) {
  return SKIN_METADATA[theme] || SKIN_METADATA.dark;
}
