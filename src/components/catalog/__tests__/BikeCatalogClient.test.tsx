import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BikeCatalogClient } from "@/components/catalog/BikeCatalogClient";
import type { Bike } from "@/domain/types";

const SAMPLE_BIKES: readonly Bike[] = [
  {
    id: "bike-001",
    name: "Touring Voyager 5.0",
    frameType: "Touring",
    price: 899.0,
    taxRate: 0.19,
  },
  {
    id: "bike-003",
    name: "Speedline Carbon Race",
    frameType: "Road",
    price: 2399.0,
    taxRate: 0.19,
  },
  {
    id: "bike-005",
    name: "Rockrider Trail 29",
    frameType: "Mountain",
    price: 1099.0,
    taxRate: 0.19,
  },
];

describe("BikeCatalogClient", () => {
  it("renders bikes with formatted gross prices and links to the configurator route", () => {
    render(<BikeCatalogClient bikes={SAMPLE_BIKES} />);

    expect(screen.getByRole("status")).toHaveTextContent("Showing 3 of 3 bikes");
    expect(
      screen.getByRole("link", { name: "Touring Voyager 5.0" }),
    ).toHaveAttribute("href", "/bikes/bike-001");
    expect(screen.getByText("€1,069.81")).toBeInTheDocument();
  });

  it("filters bikes by case-insensitive name search and frame type", async () => {
    const user = userEvent.setup();
    render(<BikeCatalogClient bikes={SAMPLE_BIKES} />);

    const searchInput = screen.getByRole("searchbox", {
      name: "Search by bike name",
    });
    const frameSelect = screen.getByRole("combobox", { name: "Frame type" });

    await user.type(searchInput, "carbon");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 of 3 bikes");
    expect(
      screen.getByRole("link", { name: "Speedline Carbon Race" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Touring Voyager 5.0" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(screen.getByRole("status")).toHaveTextContent("Showing 3 of 3 bikes");

    await user.selectOptions(frameSelect, "Mountain");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 of 3 bikes");
    expect(
      screen.getByRole("link", { name: "Rockrider Trail 29" }),
    ).toBeInTheDocument();
  });

  it("shows an empty state when combined filters match no bikes and allows clearing", async () => {
    const user = userEvent.setup();
    render(<BikeCatalogClient bikes={SAMPLE_BIKES} />);

    await user.type(
      screen.getByRole("searchbox", { name: "Search by bike name" }),
      "Touring",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Frame type" }),
      "Road",
    );

    expect(screen.getByRole("status")).toHaveTextContent("Showing 0 of 3 bikes");
    expect(
      screen.getByRole("heading", { name: "No bikes match your filters" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(screen.getByRole("status")).toHaveTextContent("Showing 3 of 3 bikes");
    expect(
      screen.getByRole("link", { name: "Touring Voyager 5.0" }),
    ).toBeInTheDocument();
  });
});
