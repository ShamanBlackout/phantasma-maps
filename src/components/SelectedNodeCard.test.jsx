import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import SelectedNodeCard from "./SelectedNodeCard";

describe("SelectedNodeCard Wallet Intel", () => {
  test("renders centrality strip, clickable cross-token portfolio chips, and collapsible label history", () => {
    const onSwitchTokenAndLocateAddress = vi.fn();

    render(
      <SelectedNodeCard
        node={{
          id: "P2K3pjd8RokaqxrDrYzE5Ff4p14rkmGjFadpULuJjDVBWkA",
          label: "Hub",
          systemLabel: "Hub",
          labelType: "hub",
          labelSource: "heuristic_rubric_v2",
          shortAddr: "P2K3...WkA",
          value: 2799199,
          pct: "2.01",
          type: "large",
          sentTransactions: 10,
          receivedTransactions: 20,
          transactionCount: 30,
        }}
        copiedAddress={null}
        onCopyAddress={vi.fn()}
        explorerBase="https://explorer.phantasma.info/en/address"
        onClose={vi.fn()}
        fmtSharePct={(val) => `${Number(val).toFixed(2)}%`}
        currentSupply={139000000}
        fmtTokenAmount={(val) => Number(val).toLocaleString()}
        tokenName="SOUL"
        fmtUsdAmount={(val) => `$${Number(val).toFixed(2)}`}
        tokenPrice={0.1}
        totalTransactionCount={30}
        sparklineData={[]}
        canShowConnections
        isConnectionsView={false}
        onShowConnections={vi.fn()}
        connectionMinAmount=""
        onConnectionMinAmountChange={vi.fn()}
        onOpenTransactions={vi.fn()}
        walletIntel={{
          tokenSymbol: "SOUL",
          address: "P2K3pjd8RokaqxrDrYzE5Ff4p14rkmGjFadpULuJjDVBWkA",
          holdings: [
            {
              tokenSymbol: "SOUL",
              balance: 2799199,
              sharePct: 2.01,
              label: "Hub",
              labelType: "hub",
              isCurrentToken: true,
            },
            {
              tokenSymbol: "KCAL",
              balance: 32543,
              sharePct: 0.01,
              label: null,
              labelType: null,
              isCurrentToken: false,
            },
          ],
          centrality: {
            rank: 1,
            totalConnectedNodes: 1655,
            centralityScore: 100,
            degree: 442,
            totalVolume: 147633251,
            twoHopReach: 1803,
          },
          labelHistory: [
            {
              id: "101",
              address: "P2K3pjd8RokaqxrDrYzE5Ff4p14rkmGjFadpULuJjDVBWkA",
              previousLabel: "Accumulator",
              previousLabelType: "accumulator",
              newLabel: "Hub",
              newLabelType: "hub",
              labelSource: "heuristic_rubric_v2",
              labelConfidence: 0.99,
              changedAt: "2026-12-01T17:09:40.000Z",
            },
          ],
        }}
        onSwitchTokenAndLocateAddress={onSwitchTokenAndLocateAddress}
      />,
    );

    expect(screen.getByText("100.0/100")).toBeInTheDocument();
    expect(screen.getByText("#1 / 1,655")).toBeInTheDocument();
    expect(screen.getByText("442")).toBeInTheDocument();

    const kcalChip = screen.getByRole("button", { name: /KCAL/i });
    fireEvent.click(kcalChip);
    expect(onSwitchTokenAndLocateAddress).toHaveBeenCalledWith(
      "KCAL",
      "P2K3pjd8RokaqxrDrYzE5Ff4p14rkmGjFadpULuJjDVBWkA",
    );

    const historyToggle = screen.getByRole("button", {
      name: /Label history \(1\)/i,
    });
    expect(screen.queryByText(/Accumulator/)).not.toBeInTheDocument();
    fireEvent.click(historyToggle);
    expect(screen.getByText(/Accumulator/)).toBeInTheDocument();
    expect(screen.getByText("2026-12-01")).toBeInTheDocument();
  });
});
