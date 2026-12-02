import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SaturnTradeBanner from "./SaturnTradeBanner";

const sampleTrades = [
  {
    id: "t1",
    txHash: "14F89DECBD22C760398F247374EED6D35FC63808CF75B9564ED9AC531B5222D8",
    timestamp: new Date(Date.now() - 120_000).toISOString(),
    trader: "P2K78Cj6nAGMsB1QV8qxruZWhspoyRP3XWKdcSppDKGTg5d",
    tokenIn: "KCAL",
    amountIn: 1246.4,
    tokenOut: "TAZ",
    amountOut: 5.67,
    valueUsd: 12.5,
    kind: "swap",
  },
  {
    id: "t2",
    txHash: "FD8717B36968F59A02419DC3C00BA9FE22F6922F9E325710C33F5768A558EB8F",
    timestamp: new Date(Date.now() - 600_000).toISOString(),
    trader: "P2K78Cj6nAGMsB1QV8qxruZWhspoyRP3XWKdcSppDKGTg5d",
    tokenIn: "C",
    amountIn: 0.8191,
    tokenOut: "SOUL",
    amountOut: 36.84,
    valueUsd: null,
    kind: "swap",
  },
];

test("renders nothing when trades list is empty", () => {
  const { container } = render(<SaturnTradeBanner trades={[]} />);
  expect(container).toBeEmptyDOMElement();
});

test("renders formatted Saturn DEX trades, explorer links, pause toggle, and dismiss button", async () => {
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  const { container } = render(
    <SaturnTradeBanner
      trades={sampleTrades}
      txExplorerBase="https://explorer.phantasma.info/tx/"
      onDismiss={onDismiss}
    />,
  );

  const region = screen.getByRole("region", {
    name: /recent saturn dex trades/i,
  });
  expect(region).toHaveTextContent("SATURN DEX");
  expect(region).toHaveTextContent("1.25K");
  expect(region).toHaveTextContent("KCAL");
  expect(region).toHaveTextContent("TAZ");
  expect(region).toHaveTextContent("($12.50)");
  expect(region).toHaveTextContent("0.8191");
  expect(region).toHaveTextContent("SOUL");

  const tradeLink = screen.getByRole("link", {
    name: /1\.25K KCAL → 5\.67 TAZ/i,
  });
  expect(tradeLink).toHaveAttribute(
    "href",
    "https://explorer.phantasma.info/tx/14F89DECBD22C760398F247374EED6D35FC63808CF75B9564ED9AC531B5222D8",
  );
  expect(tradeLink).toHaveAttribute("target", "_blank");
  expect(tradeLink).toHaveAttribute("rel", "noopener noreferrer");

  const dexLink = screen.getByRole("link", { name: /saturn dex/i });
  expect(dexLink).toHaveAttribute("href", "https://ops.saturnx.cc/trade");
  expect(dexLink).toHaveAttribute("rel", "noopener noreferrer");

  const pauseBtn = screen.getByRole("button", { name: /pause trade ticker/i });
  await user.click(pauseBtn);
  expect(
    container.querySelector(".saturn-trade-ticker-track"),
  ).toHaveClass("is-paused");

  await user.click(
    screen.getByRole("button", { name: /resume trade ticker/i }),
  );
  expect(
    container.querySelector(".saturn-trade-ticker-track"),
  ).not.toHaveClass("is-paused");

  await user.click(
    screen.getByRole("button", { name: /hide saturn trades banner/i }),
  );
  expect(onDismiss).toHaveBeenCalledTimes(1);
});
