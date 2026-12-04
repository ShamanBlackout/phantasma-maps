import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import AnalyticsModal from "./AnalyticsModal";

const SAMPLE_HEALTH = {
  tokenSymbol: "SOUL",
  days: 30,
  trackedSupply: 1000000,
  currentSupply: 1000000,
  holderCount: 150,
  concentration: {
    nakamotoCoefficient: 4,
    hhiIndex: 1380.4,
    hhiTier: "low",
    giniCoefficient: 0.62,
    top10Share: 58.2,
    top50Share: 88.9,
    topWalletShare: 18.4,
  },
  issuance: {
    totalMinted: 25000,
    totalBurned: 5000,
    netIssuance: 20000,
    daily: [
      {
        bucketDate: "2026-12-01",
        mintedAmount: 15000,
        burnedAmount: 2000,
        netIssuance: 13000,
        mintCount: 2,
        burnCount: 1,
      },
      {
        bucketDate: "2026-12-02",
        mintedAmount: 10000,
        burnedAmount: 3000,
        netIssuance: 7000,
        mintCount: 1,
        burnCount: 2,
      },
    ],
  },
  holderBands: [
    {
      band: "shrimp",
      label: "Shrimp",
      rangeLabel: "< 0.01%",
      holderCount: 100,
      totalBalance: 20000,
      supplySharePct: 2.0,
    },
    {
      band: "whale",
      label: "Whale",
      rangeLabel: "≥ 5%",
      holderCount: 4,
      totalBalance: 600000,
      supplySharePct: 60.0,
    },
  ],
  dormancy: {
    activeSupplyPct: 35.5,
    dormant90dPlusPct: 48.0,
    bands: [
      {
        band: "active_30d",
        label: "Active (<30d)",
        holderCount: 42,
        totalBalance: 355000,
        supplySharePct: 35.5,
      },
      {
        band: "dormant_365d_plus",
        label: "365d+ / No Tx",
        holderCount: 80,
        totalBalance: 480000,
        supplySharePct: 48.0,
      },
    ],
  },
  velocity: {
    periodVolume: 420000,
    periodTurnoverPct: 42.0,
    annualizedVelocity: 5.11,
    avgDailyVelocityPct: 1.4,
    daily: [
      {
        bucketDate: "2026-12-01",
        transferVolume: 220000,
        supply: 1000000,
        velocityPct: 22.0,
        transactionCount: 18,
      },
      {
        bucketDate: "2026-12-02",
        transferVolume: 200000,
        supply: 1000000,
        velocityPct: 20.0,
        transactionCount: 14,
      },
    ],
  },
};

const SAMPLE_FLOWS = {
  tokenSymbol: "SOUL",
  days: 30,
  trackedSupply: 1000000,
  whaleThresholdAmount: 500,
  whaleThresholdPct: 0.05,
  dex: {
    poolAddresses: ["S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA"],
    totalBuyVolume: 90000,
    totalSellVolume: 45000,
    netFlow: 45000,
    totalBuyCount: 22,
    totalSellCount: 11,
    uniqueSwappers: 19,
    daily: [
      {
        bucketDate: "2026-12-02",
        buyVolume: 90000,
        sellVolume: 45000,
        netFlow: 45000,
        buyCount: 22,
        sellCount: 11,
        uniqueSwappers: 19,
      },
    ],
  },
  exchange: {
    trackedEntityCount: 2,
    totalInflowVolume: 15000,
    totalOutflowVolume: 50000,
    netFlow: -35000,
    totalInflowCount: 4,
    totalOutflowCount: 8,
    daily: [
      {
        bucketDate: "2026-12-02",
        inflowVolume: 15000,
        outflowVolume: 50000,
        netFlow: -35000,
        inflowCount: 4,
        outflowCount: 8,
      },
    ],
  },
  entities: [
    {
      address: "P2KKuCoinWallet1111111111111111111",
      label: "KuCoin Hot Wallet",
      labelType: "exchange",
      category: "exchange",
      inflowVolume: 15000,
      outflowVolume: 50000,
      netFlow: -35000,
      txCount: 12,
      currentBalance: 120000,
    },
  ],
  whaleTransfers: [
    {
      txHash: "0x1111",
      eventIndex: 0,
      timestamp: "2026-12-02T14:00:00.000Z",
      fromAddress: "S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA",
      fromLabel: "Saturn Pool",
      fromLabelType: "dex_pool",
      toAddress: "P2KBuyer111111111111111111111111111",
      toLabel: "Whale Buyer",
      toLabelType: "whale_accumulator",
      amount: 12000,
      shareOfSupplyPct: 1.2,
      category: "dex_buy",
    },
    {
      txHash: "0x2222",
      eventIndex: 0,
      timestamp: "2026-12-02T12:00:00.000Z",
      fromAddress: "P2KSeller11111111111111111111111111",
      fromLabel: null,
      fromLabelType: null,
      toAddress: "P2KKuCoinWallet1111111111111111111",
      toLabel: "KuCoin Hot Wallet",
      toLabelType: "exchange",
      amount: 8000,
      shareOfSupplyPct: 0.8,
      category: "exchange_inflow",
    },
  ],
};

describe("AnalyticsModal", () => {
  test("renders Token Health 5-metric suite and handles timeframe + tab controls", () => {
    const onTabChange = vi.fn();
    const onWindowDaysChange = vi.fn();

    render(
      <AnalyticsModal
        isOpen
        selectedTokenSymbol="SOUL"
        activeTab="health"
        windowDays={30}
        healthData={SAMPLE_HEALTH}
        flowsData={SAMPLE_FLOWS}
        onTabChange={onTabChange}
        onWindowDaysChange={onWindowDaysChange}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Nakamoto Coeff.")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("1,380.4")).toBeInTheDocument();
    expect(screen.getByText("5.11x")).toBeInTheDocument();
    expect(
      screen.getByText("Daily Mint, Burn & Net Issuance"),
    ).toBeInTheDocument();
    expect(screen.getByText("Holder Size Bands")).toBeInTheDocument();
    expect(screen.getByText("Dormancy / HODL Waves")).toBeInTheDocument();
    expect(screen.getByText("Shrimp")).toBeInTheDocument();
    expect(screen.getByText("Active (<30d)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "90d" }));
    expect(onWindowDaysChange).toHaveBeenCalledWith(90);

    fireEvent.click(
      screen.getByRole("tab", { name: /Exchange & DEX Flows/i }),
    );
    expect(onTabChange).toHaveBeenCalledWith("flows");
  });

  test("renders Exchange & DEX Flows tab, filters whale feed, and fires Locate/View Tx", () => {
    const onLocateAddress = vi.fn();
    const onOpenAddressTransactions = vi.fn();

    render(
      <AnalyticsModal
        isOpen
        selectedTokenSymbol="SOUL"
        tokenPrice={0.5}
        activeTab="flows"
        windowDays={30}
        healthData={SAMPLE_HEALTH}
        flowsData={SAMPLE_FLOWS}
        onLocateAddress={onLocateAddress}
        onOpenAddressTransactions={onOpenAddressTransactions}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByText("Saturn DEX Buy vs. Sell Pressure"),
    ).toBeInTheDocument();
    expect(screen.getByText("Unique DEX Swappers")).toBeInTheDocument();
    expect(screen.getByText("19")).toBeInTheDocument();
    expect(screen.getByText("Net Outflow (Bullish)")).toBeInTheDocument();
    expect(screen.getByText("DEX Buy")).toBeInTheDocument();
    expect(screen.getByText("Exchange Inflow")).toBeInTheDocument();

    // Filter feed to Exchanges only -> DEX Buy disappears
    fireEvent.click(screen.getByRole("button", { name: "Exchanges" }));
    expect(screen.queryByText("DEX Buy")).not.toBeInTheDocument();
    expect(screen.getByText("Exchange Inflow")).toBeInTheDocument();

    // Reset filter to All and trigger Locate on Map + View Tx on first whale transfer (buyer address)
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    const locateButtons = screen.getAllByRole("button", {
      name: "Locate on Map",
    });
    fireEvent.click(locateButtons[0]);
    expect(onLocateAddress).toHaveBeenCalledWith(
      "P2KBuyer111111111111111111111111111",
    );

    const viewTxButtons = screen.getAllByRole("button", { name: "View Tx" });
    fireEvent.click(viewTxButtons[1]); // 0 is entity table row, 1 is first whale transfer row
    expect(onOpenAddressTransactions).toHaveBeenCalledWith(
      "P2KBuyer111111111111111111111111111",
      "Whale Buyer",
    );
  });

  test("renders Network & Overlap tab with cross-token overlap, centrality hubs, smart money jump, and label shifts", () => {
    const onIncludeContractsChange = vi.fn();
    const onSwitchToken = vi.fn();
    const onSwitchTokenAndLocateAddress = vi.fn();
    const onLocateAddress = vi.fn();
    const onOpenAddressTransactions = vi.fn();

    const SAMPLE_NETWORK = {
      tokenSymbol: "SOUL",
      includeContracts: false,
      baseHolderCount: 1000,
      multiTokenHolderCount: 750,
      multiTokenSharePct: 75.0,
      overlapPairs: [
        {
          tokenSymbol: "KCAL",
          sharedHolders: 700,
          otherTokenHolders: 1400,
          baseOverlapPct: 70.0,
          jaccardPct: 41.2,
          sharedBaseBalance: 500000,
          sharedBaseSupplyPct: 50.0,
        },
      ],
      smartMoneyHolders: [
        {
          address: "P2KSmartWhale111111111111111111111",
          label: "Whale Accumulator",
          labelType: "whale_accumulator",
          baseBalance: 250000,
          baseSharePct: 25.0,
          tokenCount: 3,
          otherTokens: [{ tokenSymbol: "TAZ", balance: 12000 }],
        },
      ],
      centrality: {
        totalConnectedNodes: 320,
        topNodes: [
          {
            address: "P2KCenterHub1111111111111111111111",
            label: "Hub",
            labelType: "hub",
            balance: 180000,
            degree: 120,
            totalVolume: 900000,
            twoHopReach: 410,
            pageRankScore: 0.08,
            centralityScore: 98.5,
            rank: 1,
          },
        ],
      },
      labelTransitions: [
        {
          id: "44",
          address: "P2KCenterHub1111111111111111111111",
          previousLabel: "Accumulator",
          previousLabelType: "accumulator",
          newLabel: "Hub",
          newLabelType: "hub",
          labelSource: "heuristic_rubric_v2",
          labelConfidence: 0.99,
          changedAt: "2026-12-01T17:09:40.000Z",
        },
      ],
    };

    render(
      <AnalyticsModal
        isOpen
        selectedTokenSymbol="SOUL"
        activeTab="network"
        networkData={SAMPLE_NETWORK}
        includeContracts={false}
        onIncludeContractsChange={onIncludeContractsChange}
        onSwitchToken={onSwitchToken}
        onSwitchTokenAndLocateAddress={onSwitchTokenAndLocateAddress}
        onLocateAddress={onLocateAddress}
        onOpenAddressTransactions={onOpenAddressTransactions}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Multi-Token Holders")).toBeInTheDocument();
    expect(screen.getByText("Cross-Token Holder Overlap")).toBeInTheDocument();
    expect(screen.getByText("Network Centrality & Key Hubs")).toBeInTheDocument();
    expect(screen.getByText("98.5")).toBeInTheDocument();
    expect(screen.getByText("Accumulator")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Include contracts" }));
    expect(onIncludeContractsChange).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole("button", { name: "Switch" }));
    expect(onSwitchToken).toHaveBeenCalledWith("KCAL");

    fireEvent.click(screen.getByRole("button", { name: /TAZ ·/i }));
    expect(onSwitchTokenAndLocateAddress).toHaveBeenCalledWith(
      "TAZ",
      "P2KSmartWhale111111111111111111111",
    );

    const locateButtons = screen.getAllByRole("button", { name: "Locate" });
    fireEvent.click(locateButtons[1]); // 0 is transition item, 1 is centrality hub
    expect(onLocateAddress).toHaveBeenCalledWith(
      "P2KCenterHub1111111111111111111111",
    );
  });

  test("renders friendly error banner and Retry callback", () => {
    const onRetry = vi.fn();

    render(
      <AnalyticsModal
        isOpen
        selectedTokenSymbol="SOUL"
        errorMessage="HTTP 404"
        onRetry={onRetry}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      /Unable to load live analytics/i,
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("renders Gen3 supply coverage banner and tracked-vs-total Nakamoto context for partial coverage", () => {
    const PARTIAL_HEALTH = {
      ...SAMPLE_HEALTH,
      trackedSupply: 690000,
      currentSupply: 1000000,
      untrackedSupply: 310000,
      supplyCoveragePct: 69,
      concentration: {
        ...SAMPLE_HEALTH.concentration,
        nakamotoCoefficient: 42,
        nakamotoTrackedCoefficient: 8,
        supplyBasis: "current_supply",
        top10Share: 36.4,
      },
    };

    render(
      <AnalyticsModal
        isOpen
        selectedTokenSymbol="SOUL"
        activeTab="health"
        windowDays={30}
        healthData={PARTIAL_HEALTH}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Gen3 Tracked Supply Coverage")).toBeInTheDocument();
    expect(screen.getByText(/69\.0%/)).toBeInTheDocument();
    expect(
      screen.getByText(/Gen3 indexer only captures transfers from Gen3 onward/i),
    ).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText(/Top 10: 36\.4%/)).toBeInTheDocument();
    expect(screen.getByText(/Gen3 tracked ≥50%: 8/)).toBeInTheDocument();
  });

  test("renders N/A Nakamoto coefficient when Gen3 tracked supply is below 50% of total supply", () => {
    const SUB_HALF_HEALTH = {
      ...SAMPLE_HEALTH,
      trackedSupply: 400000,
      currentSupply: 1000000,
      untrackedSupply: 600000,
      supplyCoveragePct: 40,
      concentration: {
        ...SAMPLE_HEALTH.concentration,
        nakamotoCoefficient: null,
        nakamotoTrackedCoefficient: 5,
        supplyBasis: "current_supply",
        top10Share: 31.2,
      },
    };

    render(
      <AnalyticsModal
        isOpen
        selectedTokenSymbol="SOUL"
        activeTab="health"
        windowDays={30}
        healthData={SUB_HALF_HEALTH}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("N/A")).toBeInTheDocument();
    expect(
      screen.getByText(/Gen3 tracked supply <50% of total/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Gen3 tracked ≥50%: 5/)).toBeInTheDocument();
  });
});
