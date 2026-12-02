import { fireEvent, render, screen } from "@testing-library/react";
import SparklineSvg, { fillDateGaps } from "./SparklineSvg";

describe("SparklineSvg & fillDateGaps", () => {
  it("pads a single active day across the full trailing 30 UTC days", () => {
    const todayUtc = new Date().toISOString().slice(0, 10);
    const filled = fillDateGaps(
      [{ date: todayUtc, txCount: 3, volume: 450, netFlow: 120 }],
      30,
    );
    expect(filled).toHaveLength(30);
    expect(filled[filled.length - 1]).toEqual(
      expect.objectContaining({ date: todayUtc, txCount: 3, volume: 450 }),
    );
    expect(filled[0].txCount).toBe(0);
  });

  it("renders for 1 active day and opens/toggles day tooltip on mobile tap with Net flow", () => {
    const todayUtc = new Date().toISOString().slice(0, 10);
    const { container } = render(
      <SparklineSvg
        data={[
          {
            date: todayUtc,
            txCount: 4,
            volume: 1250,
            netFlow: 350,
          },
        ]}
        windowDays={30}
        height={56}
      />,
    );

    expect(
      screen.getByLabelText(/30-day wallet activity sparkline/i),
    ).toBeInTheDocument();
    const rects = container.querySelectorAll("rect");
    expect(rects).toHaveLength(30);

    // Tap the last day rect
    fireEvent.click(rects[29]);
    expect(screen.getByText(todayUtc)).toBeInTheDocument();
    expect(screen.getByText("+350")).toBeInTheDocument();

    // Tap again toggles tooltip closed
    fireEvent.click(rects[29]);
    expect(screen.queryByText(todayUtc)).not.toBeInTheDocument();
  });
});
