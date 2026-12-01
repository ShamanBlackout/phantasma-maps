import { downloadBlobFile } from "./download";

const CARD_THEME_SURFACES = {
  dark: {
    skinName: "Observatory",
    bgStart: "#050814",
    bgEnd: "#0a1126",
    accent: "#38d9e8",
    text: "#eef5ff",
    muted: "rgba(186, 206, 232, 0.78)",
    cardBg: "rgba(11, 18, 38, 0.9)",
    border: "rgba(229, 185, 92, 0.34)",
  },
  light: {
    skinName: "Studio Industrial",
    bgStart: "#f4f2ec",
    bgEnd: "#eae7df",
    accent: "#e84c1e",
    text: "#181c22",
    muted: "rgba(56, 63, 74, 0.8)",
    cardBg: "rgba(250, 249, 245, 0.96)",
    border: "rgba(24, 28, 34, 0.22)",
  },
  "ghost-blue": {
    skinName: "Synthwave HUD",
    bgStart: "#080416",
    bgEnd: "#14092b",
    accent: "#00f0ff",
    text: "#f0f4ff",
    muted: "rgba(205, 198, 242, 0.8)",
    cardBg: "rgba(17, 9, 40, 0.92)",
    border: "rgba(0, 240, 255, 0.4)",
  },
  "kcal-red": {
    skinName: "Nixie Lab",
    bgStart: "#0c0908",
    bgEnd: "#16100d",
    accent: "#ff7a1a",
    text: "#fff0dc",
    muted: "rgba(242, 196, 146, 0.78)",
    cardBg: "rgba(24, 17, 14, 0.92)",
    border: "rgba(255, 146, 64, 0.36)",
  },
};

/**
 * Renders a branded 1200x675 PNG snapshot card combining the live bubble map
 * canvas (when available) with key token or wallet metrics, and triggers a download.
 */
export async function exportSnapshotCardPng({
  canvas,
  tokenSymbol,
  title,
  subtitle,
  metrics = [],
  theme = "dark",
}) {
  if (typeof document === "undefined") {
    return false;
  }

  const palette = CARD_THEME_SURFACES[theme] || CARD_THEME_SURFACES.dark;
  const offscreen = document.createElement("canvas");
  offscreen.width = 1200;
  offscreen.height = 675;

  const ctx =
    typeof offscreen.getContext === "function"
      ? offscreen.getContext("2d")
      : null;

  if (!ctx) {
    return false;
  }

  const grad = ctx.createLinearGradient(0, 0, 1200, 675);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 675);

  // Header bar
  ctx.fillStyle = palette.accent;
  ctx.font = "700 16px Inter, system-ui, sans-serif";
  ctx.fillText(
    `PHANTASMA MAPS · ${String(tokenSymbol || "SOUL").toUpperCase()} · ${palette.skinName.toUpperCase()}`,
    48,
    54,
  );

  ctx.fillStyle = palette.text;
  ctx.font = "700 32px Inter, system-ui, sans-serif";
  ctx.fillText(String(title || "Token Distribution Snapshot"), 48, 98);

  if (subtitle) {
    ctx.fillStyle = palette.muted;
    ctx.font = "500 17px Inter, system-ui, sans-serif";
    ctx.fillText(String(subtitle), 48, 128);
  }

  // Graph preview frame
  const mapX = 48;
  const mapY = 156;
  const mapW = 720;
  const mapH = 468;
  ctx.fillStyle = palette.cardBg;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  if (canvas && canvas.width > 0 && canvas.height > 0) {
    const scale = Math.min(mapW / canvas.width, mapH / canvas.height);
    const drawW = canvas.width * scale;
    const drawH = canvas.height * scale;
    const drawX = mapX + (mapW - drawW) / 2;
    const drawY = mapY + (mapH - drawH) / 2;
    ctx.drawImage(canvas, drawX, drawY, drawW, drawH);
  }

  // Right metrics column
  const safeMetrics = Array.isArray(metrics) ? metrics.slice(0, 4) : [];
  safeMetrics.forEach((metric, index) => {
    const boxX = 796;
    const boxY = 156 + index * 120;
    const boxW = 356;
    const boxH = 104;
    ctx.fillStyle = palette.cardBg;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.fillStyle = palette.muted;
    ctx.font = "600 14px Inter, system-ui, sans-serif";
    ctx.fillText(String(metric.label || ""), boxX + 20, boxY + 34);

    ctx.fillStyle = palette.text;
    ctx.font = "700 26px Inter, system-ui, sans-serif";
    ctx.fillText(String(metric.value || "N/A"), boxX + 20, boxY + 74);
  });

  const fileName = `phantasma-maps-${String(tokenSymbol || "snapshot")
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "")}-${Date.now()}.png`;

  if (typeof offscreen.toBlob === "function") {
    const blob = await new Promise((resolve) =>
      offscreen.toBlob((result) => resolve(result), "image/png"),
    );
    if (blob) {
      downloadBlobFile(blob, "image/png", fileName);
      return true;
    }
  }

  return false;
}
