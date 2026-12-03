import {
  DEFAULT_SATURN_SWAP_BASE_URL,
  buildSaturnSwapUrl,
  isValidSaturnSymbol,
} from "./saturnLinks";

test("isValidSaturnSymbol accepts valid uppercase/lowercase symbols and rejects unsafe ones", () => {
  expect(isValidSaturnSymbol("SOUL")).toBe(true);
  expect(isValidSaturnSymbol(" kcal ")).toBe(true);
  expect(isValidSaturnSymbol("TOKEN_1.2-A")).toBe(true);

  expect(isValidSaturnSymbol("")).toBe(false);
  expect(isValidSaturnSymbol("SOUL&evil=1")).toBe(false);
  expect(isValidSaturnSymbol("../foo")).toBe(false);
  expect(isValidSaturnSymbol("<script>")).toBe(false);
  expect(isValidSaturnSymbol("A".repeat(25))).toBe(false);
});

test("buildSaturnSwapUrl creates safe deep links for confirmed listed tokens", () => {
  expect(
    buildSaturnSwapUrl("SOUL", { listedTokens: ["SOUL", "KCAL"] }),
  ).toBe(`${DEFAULT_SATURN_SWAP_BASE_URL}?from=SOUL&to=KCAL`);

  expect(
    buildSaturnSwapUrl("kcal", { listedTokens: new Set(["SOUL", "KCAL"]) }),
  ).toBe(`${DEFAULT_SATURN_SWAP_BASE_URL}?from=KCAL&to=SOUL`);

  expect(
    buildSaturnSwapUrl("ANGEL", { listedTokens: ["ANGEL"] }),
  ).toBe(`${DEFAULT_SATURN_SWAP_BASE_URL}?from=ANGEL`);
});

test("buildSaturnSwapUrl rejects unlisted tokens, invalid symbols, and unsafe base URLs", () => {
  expect(buildSaturnSwapUrl("SOUL")).toBeNull();
  expect(buildSaturnSwapUrl("SOUL", { listedTokens: [] })).toBeNull();
  expect(
    buildSaturnSwapUrl("CROWN", { listedTokens: ["SOUL", "KCAL"] }),
  ).toBeNull();

  expect(
    buildSaturnSwapUrl("SOUL&evil=1", { listedTokens: ["SOUL&EVIL=1"] }),
  ).toBeNull();
  expect(
    buildSaturnSwapUrl("../foo", { listedTokens: ["../FOO"] }),
  ).toBeNull();
  expect(
    buildSaturnSwapUrl("<script>", { listedTokens: ["<SCRIPT>"] }),
  ).toBeNull();

  expect(
    buildSaturnSwapUrl("SOUL", {
      baseUrl: "javascript:alert(1)",
      listedTokens: ["SOUL", "KCAL"],
    }),
  ).toBeNull();
  expect(
    buildSaturnSwapUrl("SOUL", {
      baseUrl: "http://ops.saturnx.cc/go/swap",
      listedTokens: ["SOUL", "KCAL"],
    }),
  ).toBeNull();
});
