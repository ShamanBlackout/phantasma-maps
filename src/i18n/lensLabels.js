const LENS_META_KEY_BY_MODE = {
  tier: {
    shortKey: "lens.tierShort",
    labelKey: "lens.tierLabel",
    kickerKey: "lens.tierKicker",
    summaryKey: "lens.tierSummary",
  },
  roles: {
    shortKey: "lens.rolesShort",
    labelKey: "lens.rolesLabel",
    kickerKey: "lens.rolesKicker",
    summaryKey: "lens.rolesSummary",
  },
  flow: {
    shortKey: "lens.flowShort",
    labelKey: "lens.flowLabel",
    kickerKey: "lens.flowKicker",
    summaryKey: "lens.flowSummary",
  },
  clusters: {
    shortKey: "lens.clustersShort",
    labelKey: "lens.clustersLabel",
    kickerKey: "lens.clustersKicker",
    summaryKey: "lens.clustersSummary",
  },
};

const BUCKET_KEY_BY_LENS = {
  tier: {
    minor: "lens.tierMinor",
    medium: "lens.tierMedium",
    large: "lens.tierLarge",
    major: "lens.tierMajor",
    dominant: "lens.tierDominant",
  },
  roles: {
    exchanges: "lens.roleExchanges",
    contracts: "lens.roleContracts",
    hubs: "lens.roleHubs",
    accumulators: "lens.roleAccumulators",
    distributors: "lens.roleDistributors",
    standard: "lens.roleStandard",
  },
  flow: {
    accumulating: "lens.flowAccumulating",
    net_inflow: "lens.flowNetInflow",
    balanced: "lens.flowBalanced",
    distributing: "lens.flowDistributing",
    dormant: "lens.flowDormant",
  },
};

export function resolveLensMetaText(lensMode, fallbackMeta, t) {
  const keys = LENS_META_KEY_BY_MODE[lensMode];
  if (!keys || typeof t !== "function") {
    return {
      shortLabel: fallbackMeta?.shortLabel || lensMode,
      label: fallbackMeta?.label || lensMode,
      kicker: fallbackMeta?.kicker || "",
      summary: fallbackMeta?.summary || "",
    };
  }
  return {
    shortLabel: t(keys.shortKey),
    label: t(keys.labelKey),
    kicker: t(keys.kickerKey),
    summary: t(keys.summaryKey),
  };
}

export function resolveLensBucketLabel(lensMode, bucketKey, fallbackLabel, t) {
  if (typeof t !== "function") return fallbackLabel;
  if (lensMode === "clusters" && (bucketKey === "other_clusters" || bucketKey === "isolated")) {
    return t("lens.clusterRemainder");
  }
  const key = BUCKET_KEY_BY_LENS[lensMode]?.[bucketKey];
  return key ? t(key) : fallbackLabel;
}
