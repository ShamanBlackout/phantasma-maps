import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import MobileTreemapMap from "./MobileTreemapMap";

const canvasContext = {
  arc: vi.fn(),
  beginPath: vi.fn(),
  clearRect: vi.fn(),
  clip: vi.fn(),
  closePath: vi.fn(),
  fill: vi.fn(),
  fillRect: vi.fn(),
  fillText: vi.fn(),
  lineTo: vi.fn(),
  moveTo: vi.fn(),
  quadraticCurveTo: vi.fn(),
  restore: vi.fn(),
  roundRect: vi.fn(),
  save: vi.fn(),
  setTransform: vi.fn(),
  stroke: vi.fn(),
};
const originalCanvasGetContext = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  "getContext",
);
const originalPointerEvent = window.PointerEvent;
const originalResizeObserver = global.ResizeObserver;
const originalRequestAnimationFrame = window.requestAnimationFrame;
const originalCancelAnimationFrame = window.cancelAnimationFrame;

describe("MobileTreemapMap", () => {
  beforeEach(() => {
    window.PointerEvent = class PointerEventMock extends MouseEvent {
      constructor(type, init = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? "touch";
      }
    };
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: vi.fn(() => canvasContext),
    });
    global.ResizeObserver = class ResizeObserverMock {
      observe() {}
      disconnect() {}
    };
    window.requestAnimationFrame = (cb) => window.setTimeout(cb, 0);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
    Object.values(canvasContext).forEach((fn) => fn.mockClear?.());
  });

  afterEach(() => {
    if (originalCanvasGetContext) {
      Object.defineProperty(
        HTMLCanvasElement.prototype,
        "getContext",
        originalCanvasGetContext,
      );
    } else {
      delete HTMLCanvasElement.prototype.getContext;
    }
    window.PointerEvent = originalPointerEvent;
    global.ResizeObserver = originalResizeObserver;
    window.requestAnimationFrame = originalRequestAnimationFrame;
    window.cancelAnimationFrame = originalCancelAnimationFrame;
  });

  it("renders Finviz-style cluster treemap, draws transfer flow curves, and selects on single tap", async () => {
    const onNodeClick = vi.fn();
    const onReady = vi.fn();
    const nodes = [
      { id: "wallet-a", label: "KuCoin", value: 80, type: "dominant" },
      {
        id: "S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA",
        label: "Saturn Vault",
        value: 20,
        type: "major",
      },
    ];
    const links = [
      {
        source: "wallet-a",
        target: "S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA",
        transactionVolume: 15,
      },
    ];

    const { unmount } = render(
      <MobileTreemapMap
        nodes={nodes}
        links={links}
        onNodeClick={onNodeClick}
        onNodeHover={vi.fn()}
        selectedNodeId="wallet-a"
        currentSupply={100}
        colorTheme="dark"
        onReady={onReady}
      />,
    );

    const canvas = screen.getByRole("application", {
      name: /interactive wallet treemap/i,
    });
    expect(onReady).toHaveBeenCalledWith(
      expect.objectContaining({
        fitToView: expect.any(Function),
        zoomIn: expect.any(Function),
        zoomOut: expect.any(Function),
        focusNodeById: expect.any(Function),
        getCanvas: expect.any(Function),
      }),
    );

    await waitFor(() => {
      expect(canvasContext.roundRect).toHaveBeenCalled();
      expect(canvasContext.quadraticCurveTo).toHaveBeenCalled();
    });

    expect(canvas.style.touchAction).toBe("pan-y pinch-zoom");

    const tileA = canvas.__treemapData.tiles[0];
    const tileB = canvas.__treemapData.tiles[1];
    fireEvent.pointerDown(canvas, {
      button: 0,
      clientX: tileA.cx,
      clientY: tileA.cy,
      pointerId: 1,
      pointerType: "touch",
    });
    fireEvent.pointerUp(canvas, {
      clientX: tileA.cx,
      clientY: tileA.cy,
      pointerId: 1,
      pointerType: "touch",
    });
    expect(onNodeClick).toHaveBeenNthCalledWith(1, tileA.node);

    // Tapping a different wallet tile immediately switches selection without blocking
    fireEvent.pointerDown(canvas, {
      button: 0,
      clientX: tileB.cx,
      clientY: tileB.cy,
      pointerId: 2,
      pointerType: "touch",
    });
    fireEvent.pointerUp(canvas, {
      clientX: tileB.cx,
      clientY: tileB.cy,
      pointerId: 2,
      pointerType: "touch",
    });
    expect(onNodeClick).toHaveBeenNthCalledWith(2, tileB.node);

    // Scrolling / dragging beyond tap threshold does not trigger an accidental tile click
    onNodeClick.mockClear();
    fireEvent.pointerDown(canvas, {
      button: 0,
      clientX: tileA.cx,
      clientY: tileA.cy,
      pointerId: 3,
      pointerType: "touch",
    });
    fireEvent.pointerUp(canvas, {
      clientX: tileA.cx,
      clientY: tileA.cy + 40,
      pointerId: 3,
      pointerType: "touch",
    });
    expect(onNodeClick).not.toHaveBeenCalled();

    fireEvent.keyDown(canvas, { key: "ArrowRight" });
    fireEvent.keyDown(canvas, { key: "Enter" });
    expect(onNodeClick).toHaveBeenCalled();

    unmount();
  });

  it("expands scrollable canvas height for > 20 wallets while preserving vertical scroll at 1x", async () => {
    const manyNodes = Array.from({ length: 40 }, (_, i) => ({
      id: `P2KWallet${String(i).padStart(30, "0")}`,
      label: `Wallet ${i + 1}`,
      value: 1000 - i * 20,
      type: i < 3 ? "major" : i < 12 ? "large" : "medium",
    }));

    const { unmount } = render(
      <MobileTreemapMap
        nodes={manyNodes}
        links={[]}
        onNodeClick={vi.fn()}
        onNodeHover={vi.fn()}
        selectedNodeId={null}
        currentSupply={20000}
        colorTheme="dark"
      />,
    );

    const canvas = screen.getByRole("application", {
      name: /interactive wallet treemap/i,
    });
    await waitFor(() => {
      expect(Number.parseInt(canvas.style.height, 10)).toBeGreaterThan(560);
    });
    expect(canvas.style.touchAction).toBe("pan-y pinch-zoom");
    unmount();
  });

  it.each(["dark", "kcal-red", "ghost-blue", "light"])(
    "renders treemap cleanly across %s theme",
    async (colorTheme) => {
      const { unmount } = render(
        <MobileTreemapMap
          nodes={[
            { id: "wallet-a", label: "Treasury", value: 60, type: "dominant" },
            { id: "wallet-b", label: "Whale #1", value: 40, type: "large" },
          ]}
          links={[{ source: "wallet-a", target: "wallet-b" }]}
          onNodeClick={vi.fn()}
          onNodeHover={vi.fn()}
          selectedNodeId="wallet-a"
          currentSupply={100}
          colorTheme={colorTheme}
        />,
      );

      await waitFor(() => {
        expect(canvasContext.roundRect).toHaveBeenCalled();
        expect(canvasContext.fillText).toHaveBeenCalled();
      });
      unmount();
    },
  );

  it("filters and expands a selected cluster pill cleanly while preserving vertical scroll", async () => {
    const nodes = [
      { id: "kucoin", label: "KuCoin", value: 800, type: "dominant" },
      {
        id: "S3dCxj4CLFc5WsFwDMuzP85dygnRzsWo7NVaecHurU2VmMA",
        label: "Saturn Vault",
        value: 500,
        type: "major",
      },
      { id: "whale-1", label: "Whale #1", value: 250, type: "large" },
      { id: "holder-1", label: "P2K1...xyz", value: 12, type: "minor" },
    ];

    const { unmount } = render(
      <MobileTreemapMap
        nodes={nodes}
        links={[]}
        onNodeClick={vi.fn()}
        onNodeHover={vi.fn()}
        selectedNodeId={null}
        currentSupply={2000}
        colorTheme="dark"
      />,
    );

    const canvas = screen.getByRole("application", {
      name: /interactive wallet treemap/i,
    });
    const allBtn = screen.getByRole("button", { name: /^All\s*4$/i });
    const dexBtn = screen.getByRole("button", { name: /^DEX\s*1$/i });
    expect(allBtn).toHaveAttribute("aria-pressed", "true");
    expect(dexBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(dexBtn);
    await waitFor(() => {
      expect(canvas.__treemapData.groups).toHaveLength(1);
      expect(canvas.__treemapData.groups[0].key).toBe("dex_contracts");
    });
    expect(dexBtn).toHaveAttribute("aria-pressed", "true");
    expect(canvas.style.touchAction).toBe("pan-y pinch-zoom");

    fireEvent.click(allBtn);
    await waitFor(() => {
      expect(canvas.__treemapData.groups).toHaveLength(4);
    });
    expect(allBtn).toHaveAttribute("aria-pressed", "true");

    unmount();
  });
});
