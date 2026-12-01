import { render, screen } from "@testing-library/react";
import MapLoadingOverlay from "./MapLoadingOverlay";

describe("MapLoadingOverlay themed variants", () => {
  it("renders Observatory astrolabe loader for dark theme", () => {
    const { container } = render(
      <MapLoadingOverlay
        clampedMapLoadingProgress={64}
        colorTheme="dark"
        isMapLoaderExiting={false}
        loadingThemeStyle={{}}
        mapLoadingAriaStatus="Loading SOUL map 64%"
        mapLoadingStageDetail="Mapping topology"
        mapLoadingEvidenceDetail="200 wallets"
        tokenSymbol="SOUL"
      />,
    );

    const overlay = container.querySelector(".map-loading-overlay");
    expect(overlay).toHaveAttribute("data-loader-theme", "observatory");
    expect(screen.getByText(/OBSERVATORY · SOUL/)).toBeInTheDocument();
    expect(screen.getByText("64%")).toBeInTheDocument();
    expect(screen.getByText("Mapping topology")).toBeInTheDocument();
    expect(screen.getByText("200 wallets")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading SOUL map 64%");
  });

  it("renders 3-tube Nixie array for kcal-red theme", () => {
    const { container } = render(
      <MapLoadingOverlay
        clampedMapLoadingProgress={7}
        colorTheme="kcal-red"
        isMapLoaderExiting={false}
        loadingThemeStyle={{}}
        mapLoadingAriaStatus="Loading KCAL"
        mapLoadingStageDetail="Warming filaments"
        mapLoadingEvidenceDetail="120 links"
        tokenSymbol="KCAL"
      />,
    );

    const overlay = container.querySelector(".map-loading-overlay");
    expect(overlay).toHaveAttribute("data-loader-theme", "nixie");
    expect(screen.getByText(/NIXIE LAB \/\/ KCAL/)).toBeInTheDocument();
    const digits = container.querySelectorAll(".nixie-active-digit");
    expect(Array.from(digits).map((el) => el.textContent)).toEqual(["0", "0", "7"]);
  });

  it("renders Synthwave HUD radar and segmented progress for ghost-blue theme", () => {
    const { container } = render(
      <MapLoadingOverlay
        clampedMapLoadingProgress={50}
        colorTheme="ghost-blue"
        isMapLoaderExiting={false}
        loadingThemeStyle={{}}
        mapLoadingAriaStatus="Loading GHOST"
        mapLoadingStageDetail="Scanning vectors"
        mapLoadingEvidenceDetail="50 nodes"
        tokenSymbol="GHOST"
      />,
    );

    const overlay = container.querySelector(".map-loading-overlay");
    expect(overlay).toHaveAttribute("data-loader-theme", "synthwave");
    expect(screen.getByText(/SYNTHWAVE HUD \/\/ GHOST/)).toBeInTheDocument();
    expect(container.querySelectorAll(".hud-segment.is-lit")).toHaveLength(5);
  });

  it("renders Studio Industrial LCD readout for light theme", () => {
    const { container } = render(
      <MapLoadingOverlay
        clampedMapLoadingProgress={100}
        colorTheme="light"
        isMapLoaderExiting={true}
        loadingThemeStyle={{}}
        mapLoadingAriaStatus="Complete"
        mapLoadingStageDetail="Ready"
        mapLoadingEvidenceDetail="300 wallets"
        tokenSymbol="SOUL"
      />,
    );

    const overlay = container.querySelector(".map-loading-overlay");
    expect(overlay).toHaveAttribute("data-loader-theme", "industrial");
    expect(overlay).toHaveClass("is-exiting");
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText(/STUDIO \/\/ SOUL/)).toBeInTheDocument();
  });
});
