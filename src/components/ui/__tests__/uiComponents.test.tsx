import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  PriceTag,
  ProductCard,
  QuantitySlider,
} from "@/components/ui";

describe("UI design system components", () => {
  describe("Alert", () => {
    it("uses role='alert' for error, role='status' for success, and no live role for static info", () => {
      const { rerender } = render(
        <Alert variant="error" title="Order failed">
          Please review your cart.
        </Alert>,
      );

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Order failedPlease review your cart.",
      );

      rerender(
        <Alert variant="success" title="Order confirmed">
          Order #123 created.
        </Alert>,
      );

      expect(screen.getByRole("status")).toHaveTextContent("Order #123 created.");

      rerender(<Alert variant="info">Prices include 19% VAT.</Alert>);

      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(screen.getByText("Prices include 19% VAT.")).toBeInTheDocument();
    });
  });

  describe("Badge", () => {
    it("renders text content", () => {
      render(<Badge variant="brand">Touring</Badge>);
      expect(screen.getByText("Touring")).toBeInTheDocument();
    });
  });

  describe("Button & ButtonLink", () => {
    it("defaults to type='button' and disables with aria-busy while loading", () => {
      const { rerender } = render(<Button>Add to cart</Button>);

      const button = screen.getByRole("button", { name: "Add to cart" });
      expect(button).toHaveAttribute("type", "button");
      expect(button).toBeEnabled();
      expect(button).not.toHaveAttribute("aria-busy");

      rerender(
        <Button isLoading loadingLabel="Placing order...">
          Place order
        </Button>,
      );

      const loadingButton = screen.getByRole("button", {
        name: "Placing order...",
      });
      expect(loadingButton).toBeDisabled();
      expect(loadingButton).toHaveAttribute("aria-busy", "true");
    });

    it("renders a native anchor for ButtonLink", () => {
      render(<ButtonLink href="/cart">View cart</ButtonLink>);
      const link = screen.getByRole("link", { name: "View cart" });
      expect(link).toHaveAttribute("href", "/cart");
    });
  });

  describe("PriceTag", () => {
    it("formats gross price in en-IE EUR with VAT note and optional net amount", () => {
      render(
        <PriceTag
          label="Bundle total"
          grossCents={106981}
          netCents={89900}
          taxRate={0.19}
        />,
      );

      expect(screen.getByText("Bundle total")).toBeInTheDocument();
      expect(screen.getByText("€1,069.81")).toBeInTheDocument();
      expect(screen.getByText("incl. 19% VAT")).toBeInTheDocument();
      expect(screen.getByText("Net €899.00")).toBeInTheDocument();
    });
  });

  describe("ProductCard", () => {
    it("renders a semantic article with link heading when enabled and suppresses link when disabled", () => {
      const { rerender } = render(
        <ProductCard
          title="Touring Voyager 5.0"
          headingLevel="h2"
          href="/bikes/bike-001"
          badge={<Badge>Touring</Badge>}
        />,
      );

      const link = screen.getByRole("link", { name: "Touring Voyager 5.0" });
      expect(link).toHaveAttribute("href", "/bikes/bike-001");
      expect(
        screen.getByRole("heading", { level: 2, name: "Touring Voyager 5.0" }),
      ).toBeInTheDocument();

      rerender(
        <ProductCard
          title="Carbon Aero Handlebar Extension"
          href="/bikes/bike-001"
          disabled
          disabledReason="Not compatible with Touring frames (fits: Road)"
        />,
      );

      expect(
        screen.queryByRole("link", { name: "Carbon Aero Handlebar Extension" }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText("Not compatible with Touring frames (fits: Road)"),
      ).toBeInTheDocument();
      expect(screen.getByRole("article")).toHaveAttribute(
        "data-disabled",
        "true",
      );
    });
  });

  describe("QuantitySlider", () => {
    it("connects label, exposes aria-valuetext, and emits numeric changes within bounds", () => {
      const handleChange = vi.fn();

      render(
        <QuantitySlider
          label="Helmet quantity"
          value={2}
          min={0}
          max={4}
          hint="Maximum 4 per bike"
          onChange={handleChange}
        />,
      );

      const slider = screen.getByRole("slider", { name: "Helmet quantity" });
      expect(slider).toHaveValue("2");
      expect(slider).toHaveAttribute("min", "0");
      expect(slider).toHaveAttribute("max", "4");
      expect(slider).toHaveAttribute("step", "1");
      expect(slider).toHaveAttribute("aria-valuetext", "2 of 4");
      expect(slider).toHaveAccessibleDescription("Maximum 4 per bike");
      expect(screen.getByText("2 / 4")).toBeInTheDocument();

      fireEvent.change(slider, { target: { value: "3" } });
      expect(handleChange).toHaveBeenCalledWith(3);
    });

    it("supports disabled state for incompatible accessories", () => {
      render(
        <QuantitySlider
          label="Rear rack quantity"
          value={0}
          max={1}
          disabled
          onChange={() => {}}
        />,
      );

      expect(
        screen.getByRole("slider", { name: "Rear rack quantity" }),
      ).toBeDisabled();
    });
  });
});
