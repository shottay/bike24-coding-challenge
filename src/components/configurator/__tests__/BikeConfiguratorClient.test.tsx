import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { BikeConfiguratorClient } from "@/components/configurator/BikeConfiguratorClient";
import { CartProvider } from "@/context/CartContext";
import type { Accessory, Bike } from "@/domain/types";
import { CART_STORAGE_KEY } from "@/lib/cartStorage";

const ROAD_BIKE: Bike = {
  id: "bike-003",
  name: "Speedline Carbon Race",
  frameType: "Road",
  price: 2399.0,
  taxRate: 0.19,
};

const SAMPLE_ACCESSORIES: readonly Accessory[] = [
  {
    id: "acc-003",
    name: "LED Light Set Front & Rear",
    price: 34.95,
    taxRate: 0.19,
    compatibleFrameTypes: ["Touring", "Road", "Mountain", "Urban"],
    maxAmount: 2,
  },
  {
    id: "acc-011",
    name: "Carbon Aero Handlebar Extension",
    price: 129.0,
    taxRate: 0.19,
    compatibleFrameTypes: ["Road"],
    maxAmount: 1,
  },
  {
    id: "acc-007",
    name: "Aluminum Rear Rack",
    price: 44.0,
    taxRate: 0.19,
    compatibleFrameTypes: ["Touring", "Urban", "E-Cargo", "E-Urban"],
    maxAmount: 1,
  },
];

describe("BikeConfiguratorClient", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("partitions compatible and incompatible accessories and disables incompatible sliders with reasons", () => {
    render(
      <CartProvider>
        <BikeConfiguratorClient
          bike={ROAD_BIKE}
          accessories={SAMPLE_ACCESSORIES}
        />
      </CartProvider>,
    );

    expect(
      screen.getByRole("navigation", { name: "Breadcrumbs" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Speedline Carbon Race" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Compatible accessories (2)",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Incompatible accessories (1)",
      }),
    ).toBeInTheDocument();

    const compatibleSlider = screen.getByRole("slider", {
      name: "LED Light Set Front & Rear quantity",
    });
    expect(compatibleSlider).toBeEnabled();
    expect(compatibleSlider).toHaveAttribute("max", "2");

    const incompatibleSlider = screen.getByRole("slider", {
      name: "Aluminum Rear Rack quantity",
    });
    expect(incompatibleSlider).toBeDisabled();
    expect(incompatibleSlider).toHaveValue("0");
    expect(
      screen.getByText(
        "Not compatible with Road frames (fits: Touring, Urban, E-Cargo, E-Urban)",
      ),
    ).toBeInTheDocument();
  });

  it("recalculates live bundle gross total and adds configured bundle to cart", () => {
    render(
      <CartProvider>
        <BikeConfiguratorClient
          bike={ROAD_BIKE}
          accessories={SAMPLE_ACCESSORIES}
        />
      </CartProvider>,
    );

    const lightSlider = screen.getByRole("slider", {
      name: "LED Light Set Front & Rear quantity",
    });

    // Base bike: 2399.00 * 1.19 = 2854.81 EUR
    // 2 x LED Light Set: 2 * round(34.95 * 1.19) = 2 * 41.59 = 83.18 EUR
    // Bundle total: 2937.99 EUR
    fireEvent.change(lightSlider, { target: { value: "2" } });

    expect(screen.getByText("Line total: €83.18")).toBeInTheDocument();
    expect(screen.getByText("€2,937.99")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Add bundle to cart" }),
    );

    const confirmation = screen.getByRole("status");
    expect(confirmation).toHaveTextContent("Bundle added to cart");
    expect(confirmation).toHaveTextContent("€2,937.99");
    expect(screen.getByRole("link", { name: "Go to cart" })).toHaveAttribute(
      "href",
      "/cart",
    );

    const persisted = JSON.parse(
      window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]",
    );
    expect(persisted).toHaveLength(1);
    expect(persisted[0].bikeId).toBe("bike-003");
    expect(persisted[0].accessories).toEqual([
      { accessoryId: "acc-003", quantity: 2 },
    ]);
  });

  it("resets selected accessories back to zero", () => {
    render(
      <CartProvider>
        <BikeConfiguratorClient
          bike={ROAD_BIKE}
          accessories={SAMPLE_ACCESSORIES}
        />
      </CartProvider>,
    );

    const aeroSlider = screen.getByRole("slider", {
      name: "Carbon Aero Handlebar Extension quantity",
    });

    fireEvent.change(aeroSlider, { target: { value: "1" } });
    expect(aeroSlider).toHaveValue("1");

    fireEvent.click(screen.getByRole("button", { name: "Reset accessories" }));
    expect(aeroSlider).toHaveValue("0");
  });
});
