import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import BubbleMap from "./BubbleMap";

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
  setLineDash: vi.fn(),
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

describe("BubbleMap canvas renderer", () => {
  beforeEach(() => {
    window.PointerEvent = class PointerEventMock extends MouseEvent {
      constructor(type, init = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? "mouse";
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
    window.requestAnimationFrame = (callback) => window.setTimeout(callback, 0);
    window.cancelAnimationFrame = (frame) => window.clearTimeout(frame);
    Object.values(canvasContext).forEach((method) => {
      if (typeof method?.mockClear === "function") {
        method.mockClear();
      }
    });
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
    if (originalResizeObserver) {
      global.ResizeObserver = originalResizeObserver;
    } else {
      delete global.ResizeObserver;
    }
    window.requestAnimationFrame = originalRequestAnimationFrame;
    window.cancelAnimationFrame = originalCancelAnimationFrame;
  });

  it("draws the graph on a canvas and supports keyboard node selection", async () => {
    const onNodeClick = vi.fn();
    const onReady = vi.fn();
    const nodes = [
      { id: "wallet-a", label: "Wallet A", value: 80, type: "dominant" },
      { id: "wallet-b", label: "Wallet B", value: 20, type: "minor" },
    ];
    const links = [{ source: "wallet-a", target: "wallet-b" }];
    const { rerender, unmount } = render(
      <BubbleMap
        nodes={nodes}
        links={links}
        onNodeClick={onNodeClick}
        onNodeHover={vi.fn()}
        selectedNodeId={null}
        currentSupply={100}
        colorTheme="dark"
        moverNodeIds={["wallet-a"]}
        watchlistedNodeIds={["wallet-b"]}
        onReady={onReady}
      />,
    );
    const canvas = screen.getByRole("application", {
      name: /interactive wallet graph/i,
    });

    expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledWith("2d");
    expect(onReady).toHaveBeenCalledWith(
      expect.objectContaining({
        fitToView: expect.any(Function),
        zoomIn: expect.any(Function),
        zoomOut: expect.any(Function),
        focusNodeById: expect.any(Function),
      }),
    );
    await waitFor(() => {
      expect(canvasContext.arc).toHaveBeenCalled();
      expect(canvasContext.moveTo).toHaveBeenCalled();
    });

    fireEvent.keyDown(canvas, { key: "ArrowRight" });
    fireEvent.keyDown(canvas, { key: "Enter" });
    expect(onNodeClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: "wallet-a" }),
    );
    const simulation = canvas.__simulation;
    rerender(
      <BubbleMap
        nodes={nodes}
        links={links}
        onNodeClick={onNodeClick}
        onNodeHover={vi.fn()}
        selectedNodeId={null}
        currentSupply={200}
        colorTheme="dark"
      />,
    );
    expect(canvas.__simulation).toBe(simulation);

    onNodeClick.mockClear();
    const targetNode = canvas.__graphData.nodes[0];
    fireEvent.pointerDown(canvas, {
      button: 0,
      clientX: targetNode.x,
      clientY: targetNode.y,
      pointerId: 1,
      pointerType: "mouse",
    });
    fireEvent.pointerUp(canvas, {
      clientX: targetNode.x,
      clientY: targetNode.y,
      pointerId: 1,
      pointerType: "mouse",
    });
    expect(onNodeClick).toHaveBeenCalledWith(targetNode);
    unmount();
  });

  it.each(["dark", "kcal-red", "ghost-blue", "light"])(
    "renders skin backdrop and node flourishes cleanly for %s theme",
    async (colorTheme) => {
      const nodes = [
        { id: "wallet-a", label: "Wallet A", value: 80, type: "dominant" },
        { id: "wallet-b", label: "Wallet B", value: 20, type: "minor" },
      ];
      const links = [{ source: "wallet-a", target: "wallet-b" }];
      const { unmount } = render(
        <BubbleMap
          nodes={nodes}
          links={links}
          onNodeClick={vi.fn()}
          onNodeHover={vi.fn()}
          selectedNodeId="wallet-a"
          currentSupply={100}
          colorTheme={colorTheme}
        />,
      );

      await waitFor(() => {
        expect(canvasContext.arc).toHaveBeenCalled();
        expect(canvasContext.stroke).toHaveBeenCalled();
      });

      unmount();
    },
  );

  it("renders the Option 1 mobile treemap view when isMobileViewport is true", async () => {
    const { unmount } = render(
      <BubbleMap
        nodes={[
          { id: "wallet-a", label: "KuCoin", value: 70, type: "dominant" },
          { id: "wallet-b", label: "Whale #1", value: 30, type: "large" },
        ]}
        links={[{ source: "wallet-a", target: "wallet-b" }]}
        onNodeClick={vi.fn()}
        onNodeHover={vi.fn()}
        selectedNodeId="wallet-a"
        currentSupply={100}
        colorTheme="dark"
        isMobileViewport={true}
      />,
    );

    const treemapCanvas = await screen.findByRole("application", {
      name: /interactive wallet treemap/i,
    });
    expect(treemapCanvas).toBeInTheDocument();
    await waitFor(() => {
      expect(canvasContext.roundRect).toHaveBeenCalled();
    });
    unmount();
  });

  it("avoids idle RAF burn with moverNodeIds and pauses active pulse loop when isCanvasPaused is true", async () => {
    const rafSpy = vi.spyOn(window, "requestAnimationFrame");
    const getPulseRafCalls = () =>
      rafSpy.mock.calls.filter(([fn]) => fn?.name === "tickPulse");
    const nodes = [
      { id: "wallet-a", label: "Wallet A", value: 80, type: "dominant" },
      { id: "wallet-b", label: "Wallet B", value: 20, type: "minor" },
    ];
    const links = [{ source: "wallet-a", target: "wallet-b" }];

    const { rerender, unmount } = render(
      <BubbleMap
        nodes={nodes}
        links={links}
        onNodeClick={vi.fn()}
        onNodeHover={vi.fn()}
        selectedNodeId={null}
        currentSupply={100}
        colorTheme="dark"
        moverNodeIds={["wallet-a"]}
        isCanvasPaused={false}
      />,
    );

    await waitFor(() => {
      expect(canvasContext.arc).toHaveBeenCalled();
    });

    // Zero idle pulse RAF loop even when moverNodeIds is populated
    await new Promise((resolve) => window.setTimeout(resolve, 40));
    expect(getPulseRafCalls()).toHaveLength(0);

    // Selecting a node activates the pulse RAF loop when unpaused
    rerender(
      <BubbleMap
        nodes={nodes}
        links={links}
        onNodeClick={vi.fn()}
        onNodeHover={vi.fn()}
        selectedNodeId="wallet-a"
        currentSupply={100}
        colorTheme="dark"
        moverNodeIds={["wallet-a"]}
        isCanvasPaused={false}
      />,
    );

    await waitFor(() => {
      expect(getPulseRafCalls().length).toBeGreaterThan(0);
    });

    // Setting isCanvasPaused=true stops scheduling further pulse frames
    rerender(
      <BubbleMap
        nodes={nodes}
        links={links}
        onNodeClick={vi.fn()}
        onNodeHover={vi.fn()}
        selectedNodeId="wallet-a"
        currentSupply={100}
        colorTheme="dark"
        moverNodeIds={["wallet-a"]}
        isCanvasPaused={true}
      />,
    );

    rafSpy.mockClear();
    await new Promise((resolve) => window.setTimeout(resolve, 45));
    expect(getPulseRafCalls()).toHaveLength(0);

    rafSpy.mockRestore();
    unmount();
  });

  it("syncs canvas backing size and auto-fits camera when switching from mobile to desktop", async () => {
    const originalClientWidth = Object.getOwnPropertyDescriptor(
      HTMLCanvasElement.prototype,
      "clientWidth",
    );
    const originalClientHeight = Object.getOwnPropertyDescriptor(
      HTMLCanvasElement.prototype,
      "clientHeight",
    );
    Object.defineProperty(HTMLCanvasElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 1160,
    });
    Object.defineProperty(HTMLCanvasElement.prototype, "clientHeight", {
      configurable: true,
      get: () => 792,
    });

    try {
      const nodes = [
        { id: "wallet-a", label: "Wallet A", value: 80, type: "dominant" },
        { id: "wallet-b", label: "Wallet B", value: 20, type: "minor" },
      ];
      const links = [{ source: "wallet-a", target: "wallet-b" }];

      const { rerender, unmount } = render(
        <BubbleMap
          nodes={nodes}
          links={links}
          onNodeClick={vi.fn()}
          onNodeHover={vi.fn()}
          selectedNodeId={null}
          currentSupply={100}
          colorTheme="dark"
          isMobileViewport={true}
        />,
      );

      expect(
        await screen.findByRole("application", {
          name: /interactive wallet treemap/i,
        }),
      ).toBeInTheDocument();

      canvasContext.setTransform.mockClear();

      rerender(
        <BubbleMap
          nodes={nodes}
          links={links}
          onNodeClick={vi.fn()}
          onNodeHover={vi.fn()}
          selectedNodeId={null}
          currentSupply={100}
          colorTheme="dark"
          isMobileViewport={false}
        />,
      );

      const canvas = screen.getByRole("application", {
        name: /interactive wallet graph/i,
      });

      expect(canvas.width).toBe(1160);
      expect(canvas.height).toBe(792);

      await waitFor(() => {
        const fittedCall = canvasContext.setTransform.mock.calls.find(
          ([scaleX, , , scaleY, translateX, translateY]) =>
            scaleX > 0 &&
            scaleX < 1 &&
            scaleY > 0 &&
            scaleY < 1 &&
            translateX > 0 &&
            translateY > 0,
        );
        expect(fittedCall).toBeDefined();
      });

      unmount();
    } finally {
      if (originalClientWidth) {
        Object.defineProperty(
          HTMLCanvasElement.prototype,
          "clientWidth",
          originalClientWidth,
        );
      } else {
        delete HTMLCanvasElement.prototype.clientWidth;
      }
      if (originalClientHeight) {
        Object.defineProperty(
          HTMLCanvasElement.prototype,
          "clientHeight",
          originalClientHeight,
        );
      } else {
        delete HTMLCanvasElement.prototype.clientHeight;
      }
    }
  });
});
