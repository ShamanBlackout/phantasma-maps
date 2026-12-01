import { useState } from "react";
import { MAPS_API_BASE_URL } from "../config/appConfig";

const SAFE_ICON_SRC_PATTERN =
  /^(data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+|https:\/\/\S+)$/i;

function resolveTokenIconSrc({ symbol, iconUrl, hasOnChainIcon }) {
  const cleanDirect = String(iconUrl || "").trim();
  if (cleanDirect && SAFE_ICON_SRC_PATTERN.test(cleanDirect)) {
    return cleanDirect;
  }

  const cleanSymbol = String(symbol || "")
    .trim()
    .toUpperCase();
  if (!hasOnChainIcon || !cleanSymbol) {
    return "";
  }

  const base = String(MAPS_API_BASE_URL || "").replace(/\/+$/, "");
  return `${base}/tokens/${encodeURIComponent(cleanSymbol)}/icon`;
}

export default function TokenIcon({
  symbol,
  iconUrl = "",
  hasOnChainIcon = false,
  size = 20,
  className = "",
}) {
  const [failedSrc, setFailedSrc] = useState("");
  const resolvedSrc = resolveTokenIconSrc({
    symbol,
    iconUrl,
    hasOnChainIcon,
  });
  const canRenderImage = Boolean(resolvedSrc && failedSrc !== resolvedSrc);

  const cleanSymbol = String(symbol || "")
    .trim()
    .toUpperCase();
  const monogram = cleanSymbol ? cleanSymbol.slice(0, 2) : "◈";
  const boxStyle = { width: `${size}px`, height: `${size}px` };

  if (canRenderImage) {
    return (
      <img
        className={`token-icon-img ${className}`.trim()}
        src={resolvedSrc}
        alt=""
        width={size}
        height={size}
        style={boxStyle}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(resolvedSrc)}
      />
    );
  }

  return (
    <span
      className={`token-icon-fallback ${className}`.trim()}
      style={{
        ...boxStyle,
        fontSize: `${Math.max(8, Math.round(size * 0.42))}px`,
      }}
      aria-hidden="true"
    >
      {monogram}
    </span>
  );
}
