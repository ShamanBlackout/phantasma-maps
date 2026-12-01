const THEME_VARIANT_MAP = {
  "kcal-red": "nixie",
  "ghost-blue": "synthwave",
  light: "industrial",
  dark: "observatory",
};

const ASTROLABE_CIRCUMFERENCE = 2 * Math.PI * 40;
const SYNTHWAVE_SEGMENTS = Array.from({ length: 10 }, (_, index) => index);
const INDUSTRIAL_TICKS = Array.from({ length: 21 }, (_, index) => index);

function resolveLoaderVariant(colorTheme) {
  return THEME_VARIANT_MAP[String(colorTheme || "dark").trim()] || "observatory";
}

function clampProgress(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(100, Math.round(numeric)));
}

function ObservatoryLoader({ progress, tokenLabel }) {
  const dashOffset =
    ASTROLABE_CIRCUMFERENCE - (ASTROLABE_CIRCUMFERENCE * progress) / 100;

  return (
    <div className="loader-observatory-stage">
      <div className="loader-kicker">
        OBSERVATORY{tokenLabel ? ` · ${tokenLabel}` : ""}
      </div>
      <svg
        className="loader-astrolabe-svg"
        viewBox="0 0 120 120"
        aria-hidden="true"
      >
        <g className="loader-astro-crosshairs">
          <line x1="60" y1="6" x2="60" y2="114" />
          <line x1="6" y1="60" x2="114" y2="60" />
        </g>
        <circle
          className="loader-astro-outer"
          cx="60"
          cy="60"
          r="52"
          fill="none"
        />
        <g className="loader-astro-orbit">
          <ellipse
            className="loader-astro-ellipse"
            cx="60"
            cy="60"
            rx="46"
            ry="24"
            fill="none"
          />
          <circle className="loader-astro-planet" cx="106" cy="60" r="2.8" />
        </g>
        <circle
          className="loader-astro-track"
          cx="60"
          cy="60"
          r="40"
          fill="none"
        />
        <circle
          className="loader-astro-fill"
          cx="60"
          cy="60"
          r="40"
          fill="none"
          strokeDasharray={ASTROLABE_CIRCUMFERENCE.toFixed(2)}
          strokeDashoffset={dashOffset.toFixed(2)}
        />
        <text
          className="loader-astro-pct"
          x="60"
          y="60"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {progress}%
        </text>
      </svg>
    </div>
  );
}

function NixieLoader({ progress, tokenLabel }) {
  const digits = String(progress).padStart(3, "0").split("");

  return (
    <div className="loader-nixie-stage">
      <div className="loader-kicker">
        NIXIE LAB{tokenLabel ? ` // ${tokenLabel}` : ""}
      </div>
      <div className="nixie-tube-bank" aria-hidden="true">
        {digits.map((digit, index) => (
          <div key={index} className="nixie-tube">
            <div className="nixie-tube-glass">
              <span className="nixie-ghost-digit">8</span>
              <span className="nixie-active-digit">{digit}</span>
            </div>
            <div className="nixie-tube-base" />
          </div>
        ))}
        <div className="nixie-unit-bulb">%</div>
      </div>
      <svg
        className="nixie-scope-svg"
        viewBox="0 0 180 28"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          className="nixie-scope-wave"
          d="M 0 14 Q 15 2, 30 14 T 60 14 T 90 14 T 120 14 T 150 14 T 180 14"
          fill="none"
        />
      </svg>
      <div className="nixie-progress-rail" aria-hidden="true">
        <div
          className="nixie-progress-fill"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

function SynthwaveLoader({ progress, tokenLabel }) {
  const litSegments = Math.round((progress / 100) * SYNTHWAVE_SEGMENTS.length);

  return (
    <div className="loader-synthwave-stage">
      <div className="loader-kicker">
        SYNTHWAVE HUD{tokenLabel ? ` // ${tokenLabel}` : ""}
      </div>
      <div className="hud-frame" aria-hidden="true">
        <span className="hud-bracket hud-bracket-tl" />
        <span className="hud-bracket hud-bracket-tr" />
        <span className="hud-bracket hud-bracket-bl" />
        <span className="hud-bracket hud-bracket-br" />
        <svg className="hud-radar-svg" viewBox="0 0 120 120">
          <defs>
            <linearGradient id="synthSunGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff2e93" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#ffb800" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <circle
            className="hud-sun-disc"
            cx="60"
            cy="60"
            r="26"
            fill="url(#synthSunGrad)"
          />
          <g className="hud-sun-slices">
            <rect x="30" y="54" width="60" height="3" />
            <rect x="30" y="61" width="60" height="3.5" />
            <rect x="30" y="69" width="60" height="4" />
          </g>
          <circle
            className="hud-ring-outer"
            cx="60"
            cy="60"
            r="50"
            fill="none"
          />
          <circle
            className="hud-ring-inner"
            cx="60"
            cy="60"
            r="41"
            fill="none"
          />
          <text
            className="hud-pct-text"
            x="60"
            y="60"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {progress}%
          </text>
        </svg>
        <div className="hud-segment-rail">
          {SYNTHWAVE_SEGMENTS.map((segment) => (
            <span
              key={segment}
              className={`hud-segment ${segment < litSegments ? "is-lit" : ""}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function IndustrialLoader({ progress, tokenLabel }) {
  const paddedPct = String(progress).padStart(3, "0");

  return (
    <div className="industrial-loader-unit" aria-hidden="true">
      <div className="industrial-unit-head">
        <span className="industrial-unit-id">
          STUDIO // {tokenLabel || "MAP"}
        </span>
        <span className="industrial-status-led" />
      </div>
      <div className="industrial-lcd-bezel">
        <span className="industrial-lcd-label">SYNC BUFFER</span>
        <span className="industrial-lcd-value">{paddedPct}%</span>
      </div>
      <div className="industrial-gauge">
        <div className="industrial-gauge-ticks">
          {INDUSTRIAL_TICKS.map((tick) => (
            <span
              key={tick}
              className={`industrial-tick ${tick % 5 === 0 ? "is-major" : ""}`}
            />
          ))}
        </div>
        <div className="industrial-bar-track">
          <div
            className="industrial-bar-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default function MapLoadingOverlay({
  clampedMapLoadingProgress,
  colorTheme = "dark",
  isMapLoaderExiting,
  loadingThemeStyle,
  mapLoadingAriaStatus,
  mapLoadingEvidenceDetail,
  mapLoadingStageDetail,
  tokenSymbol = "",
}) {
  const variant = resolveLoaderVariant(colorTheme);
  const progress = clampProgress(clampedMapLoadingProgress);
  const cleanToken = String(tokenSymbol || "").trim().toUpperCase();

  return (
    <div
      className={`map-loading-overlay loader-theme-${variant} ${isMapLoaderExiting ? "is-exiting" : ""}`}
      data-loader-theme={variant}
      style={loadingThemeStyle}
      aria-live="off"
    >
      <div className="visually-hidden" role="status" aria-atomic="true">
        {mapLoadingAriaStatus}
      </div>
      <div className="map-loading-center">
        {variant === "nixie" ? (
          <NixieLoader progress={progress} tokenLabel={cleanToken} />
        ) : variant === "synthwave" ? (
          <SynthwaveLoader progress={progress} tokenLabel={cleanToken} />
        ) : variant === "industrial" ? (
          <IndustrialLoader progress={progress} tokenLabel={cleanToken} />
        ) : (
          <ObservatoryLoader progress={progress} tokenLabel={cleanToken} />
        )}
        <div key={mapLoadingStageDetail} className="map-loading-stage">
          {mapLoadingStageDetail}
        </div>
        <div className="map-loading-evidence" aria-live="off">
          {mapLoadingEvidenceDetail}
        </div>
      </div>
    </div>
  );
}
