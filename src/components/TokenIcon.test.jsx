import { fireEvent, render, screen } from "@testing-library/react";
import TokenIcon from "./TokenIcon";

describe("TokenIcon", () => {
  it("renders direct on-chain iconUrl when provided", () => {
    const dataUri =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const { container } = render(
      <TokenIcon symbol="ANGEL" iconUrl={dataUri} size={24} />,
    );

    const img = container.querySelector("img.token-icon-img");
    expect(img).toHaveAttribute("src", dataUri);
    expect(img).toHaveAttribute("width", "24");
  });

  it("renders API /tokens/:symbol/icon image when hasOnChainIcon is true", () => {
    const { container } = render(
      <TokenIcon symbol="WINGO" hasOnChainIcon={true} size={18} />,
    );

    const img = container.querySelector("img.token-icon-img");
    expect(img).toHaveAttribute(
      "src",
      expect.stringMatching(/\/tokens\/WINGO\/icon$/),
    );
  });

  it("falls back to monogram badge when missing or image fails to load", () => {
    const { container } = render(<TokenIcon symbol="SOUL" size={20} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".token-icon-fallback")).toHaveTextContent(
      "SO",
    );

    const { container: errContainer } = render(
      <TokenIcon symbol="TAZ" hasOnChainIcon={true} size={20} />,
    );
    const img = errContainer.querySelector("img.token-icon-img");
    expect(img).not.toBeNull();
    fireEvent.error(img);
    expect(
      errContainer.querySelector(".token-icon-fallback"),
    ).toHaveTextContent("TA");
    expect(screen.queryByRole("img")).toBeNull();
  });
});
