import {
  isSmartContractAddress,
  normalizeSystemLabel,
  resolveWalletIdentity,
} from "./walletLabels";

test("isSmartContractAddress detects S-prefixed Phantasma contract addresses", () => {
  expect(
    isSmartContractAddress("S1111111111111111111111111111111111"),
  ).toBe(true);
  expect(
    isSmartContractAddress("P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF"),
  ).toBe(false);
});

test("normalizeSystemLabel strips generic Normal and address echoes", () => {
  const addr = "P2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF";
  expect(normalizeSystemLabel("Normal", addr)).toBe("");
  expect(normalizeSystemLabel("normal", addr)).toBe("");
  expect(normalizeSystemLabel(addr, addr)).toBe("");
  expect(normalizeSystemLabel("P2K8...yEF", addr)).toBe("");
  expect(normalizeSystemLabel("Vault / Treasury", addr)).toBe(
    "Vault / Treasury",
  );
});

test("resolveWalletIdentity preserves on-chain role and verified status alongside custom alias", () => {
  const identity = resolveWalletIdentity(
    {
      id: "S2K8mNxHvT3qAaBpFsuWcY9JeGKd4kQ7Rmj6CiDyEF",
      shortAddr: "S2K8...yEF",
      systemLabel: "DEX Liquidity Pool",
      labelType: "vault",
      labelSource: "known_registry",
      labelConfidence: 1,
    },
    "My Pool Watch",
  );

  expect(identity.primaryName).toBe("My Pool Watch");
  expect(identity.customAlias).toBe("My Pool Watch");
  expect(identity.systemLabel).toBe("DEX Liquidity Pool");
  expect(identity.isContract).toBe(true);
  expect(identity.roleShort).toBe("Vault");
  expect(identity.isVerifiedSource).toBe(true);
  expect(identity.confidencePct).toBe(100);
});
