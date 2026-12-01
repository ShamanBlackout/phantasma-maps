const SMART_CONTRACT_PATTERN = /^S[a-zA-Z0-9]{20,}$/;

const VERIFIED_LABEL_SOURCES = new Set([
  "manual",
  "known_registry",
  "verified",
]);

export const LABEL_ROLE_META = {
  burn: {
    shortLabel: "Burn",
    fullLabel: "Null / Burn Address",
    tone: "role-contract",
    description: "Deterministic Phantasma burn / null sink address",
  },
  contract: {
    shortLabel: "Contract",
    fullLabel: "Smart Contract",
    tone: "role-contract",
    description: "On-chain smart contract address (S-prefix)",
  },
  hub: {
    shortLabel: "Hub",
    fullLabel: "Hub",
    tone: "role-hub",
    description: "High two-way flow across many distinct counterparties",
  },
  vault: {
    shortLabel: "Vault",
    fullLabel: "Vault / Treasury",
    tone: "role-vault",
    description: "Significant supply share with minimal outbound churn",
  },
  whale_accumulator: {
    shortLabel: "Whale +",
    fullLabel: "Whale Accumulator",
    tone: "role-whale",
    description: "Large holder steadily increasing position via net inflows",
  },
  whale_distributor: {
    shortLabel: "Whale -",
    fullLabel: "Whale Distributor",
    tone: "role-whale",
    description: "Large holder dispersing supply via net outflows",
  },
  distributor: {
    shortLabel: "Distributor",
    fullLabel: "Distributor",
    tone: "role-distributor",
    description: "Disperses tokens to a broad set of recipients",
  },
  receiver: {
    shortLabel: "Collector",
    fullLabel: "Hub Receiver",
    tone: "role-hub",
    description: "Collects inflows from many distinct senders",
  },
  trader: {
    shortLabel: "Trader",
    fullLabel: "Active Trader",
    tone: "role-trader",
    description: "Balanced high-frequency two-way transfer activity",
  },
  accumulator: {
    shortLabel: "Accumulator",
    fullLabel: "Accumulator",
    tone: "role-trader",
    description: "Strong net-inbound accumulation profile",
  },
  inbound_activity: {
    shortLabel: "Inflow+",
    fullLabel: "High Inbound Activity",
    tone: "role-activity",
    description: "Statistically elevated inbound transaction cadence",
  },
  outbound_activity: {
    shortLabel: "Outflow+",
    fullLabel: "High Outbound Activity",
    tone: "role-activity",
    description: "Statistically elevated outbound transaction cadence",
  },
  treasury: {
    shortLabel: "Treasury",
    fullLabel: "Treasury",
    tone: "role-vault",
    description: "Designated treasury wallet",
  },
  known_registry: {
    shortLabel: "Known",
    fullLabel: "Known Entity",
    tone: "role-verified",
    description: "Verified entity from the known address registry",
  },
};

function shortenFallback(address) {
  const clean = String(address || "").trim();
  if (!clean) return "Unknown";
  if (clean.length <= 10) return clean;
  return `${clean.slice(0, 4)}...${clean.slice(-3)}`;
}

export function isSmartContractAddress(address) {
  return SMART_CONTRACT_PATTERN.test(String(address || "").trim());
}

/**
 * Normalizes a server-side entity/behavioral label, stripping empty strings,
 * shortened address echoes, raw addresses, or generic "Normal" defaults.
 */
export function normalizeSystemLabel(rawLabel, address = "") {
  const clean = String(rawLabel || "").trim();
  if (!clean) return "";
  const cleanAddr = String(address || "").trim();
  if (cleanAddr && (clean === cleanAddr || clean === shortenFallback(cleanAddr))) {
    return "";
  }
  if (clean.toLowerCase() === "normal") {
    return "";
  }
  return clean;
}

function normalizeLabelTypeKey(labelType, systemLabel, isContract) {
  const rawType = String(labelType || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (rawType && rawType !== "normal" && LABEL_ROLE_META[rawType]) {
    return rawType;
  }

  const normalizedName = String(systemLabel || "")
    .trim()
    .toLowerCase()
    .replace(/[\s/]+/g, "_");
  if (normalizedName.includes("burn")) return "burn";
  if (normalizedName.includes("vault")) return "vault";
  if (normalizedName.includes("treasury")) return "treasury";
  if (normalizedName.includes("whale_accumulator")) return "whale_accumulator";
  if (normalizedName.includes("whale_distributor")) return "whale_distributor";
  if (normalizedName.includes("hub_receiver")) return "receiver";
  if (normalizedName === "hub") return "hub";
  if (normalizedName.includes("distributor")) return "distributor";
  if (normalizedName.includes("active_trader")) return "trader";
  if (normalizedName === "accumulator") return "accumulator";
  if (normalizedName.includes("high_inbound")) return "inbound_activity";
  if (normalizedName.includes("high_outbound")) return "outbound_activity";
  if (normalizedName.includes("smart_contract")) return "contract";

  if (rawType && rawType !== "normal") {
    return rawType;
  }

  return isContract ? "contract" : "";
}

/**
 * Resolves display name, behavioral role metadata, confidence, and verification
 * status without ever discarding on-chain labels when a personal nickname is set.
 */
export function resolveWalletIdentity(nodeOrEntry, explicitAlias = "") {
  const address = String(
    nodeOrEntry?.id ?? nodeOrEntry?.address ?? "",
  ).trim();
  const shortAddr =
    String(nodeOrEntry?.shortAddr || "").trim() || shortenFallback(address);
  const customAlias = String(
    explicitAlias || nodeOrEntry?.customAlias || "",
  ).trim();
  const candidateRawSystem =
    nodeOrEntry?.systemLabel !== undefined
      ? nodeOrEntry.systemLabel
      : nodeOrEntry?.originalLabel !== undefined
        ? nodeOrEntry.originalLabel
        : nodeOrEntry?.label;
  const systemLabel = normalizeSystemLabel(candidateRawSystem, address);
  const isContract = isSmartContractAddress(address);
  const roleKey = normalizeLabelTypeKey(
    nodeOrEntry?.labelType,
    systemLabel,
    isContract,
  );
  const meta = roleKey ? LABEL_ROLE_META[roleKey] ?? null : null;

  const rawSource = String(nodeOrEntry?.labelSource || "")
    .trim()
    .toLowerCase();
  const isVerifiedSource = VERIFIED_LABEL_SOURCES.has(rawSource);

  const parsedConfidence = Number(nodeOrEntry?.labelConfidence);
  const confidencePct =
    Number.isFinite(parsedConfidence) && parsedConfidence > 0
      ? Math.round(Math.min(1, parsedConfidence) * 100)
      : null;

  const primaryName =
    customAlias || systemLabel || (meta ? meta.fullLabel : "") || shortAddr;
  const roleShort =
    meta?.shortLabel ||
    (roleKey ? roleKey.replace(/_/g, " ") : "");
  const roleFull = meta?.fullLabel || systemLabel || roleShort;
  const roleTone = meta?.tone || (isVerifiedSource ? "role-verified" : "role-activity");
  const roleDescription =
    meta?.description ||
    (systemLabel ? `Labeled as ${systemLabel}` : "");

  return {
    address,
    shortAddr,
    primaryName,
    customAlias,
    systemLabel,
    isContract,
    roleKey,
    roleShort,
    roleFull,
    roleTone,
    roleDescription,
    confidencePct,
    labelSource: rawSource,
    isVerifiedSource,
  };
}
