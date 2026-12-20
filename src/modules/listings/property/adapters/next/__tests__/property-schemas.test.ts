// @vitest-environment node
import { describe, expect, it } from "vitest";
import { AdminPropertySchema } from "@/lib/validations";
import { parsePropertyInput, propertyApiSchema } from "../property-schemas";

const MINIMAL = {
  title_bg: "Къща",
  description_bg: "Двуетажна къща",
  category_id: 4,
  neighborhood_id: 2,
  operation_type: "sale",
  status: "available",
};
const YEAR = new Date().getFullYear();

/** Values to try for each field: both sides of every limit, plus the wrong kinds. */
const WRONG = [null, undefined, "", "3", true, [], {}, NaN];
const CANDIDATES: Record<string, unknown[]> = {
  title_bg: ["аб", "абв", "я".repeat(5000)],
  description_bg: ["я".repeat(9), "я".repeat(10)],
  address_bg: ["аб", "абв"],
  category_id: [0, 1, 1.5, -1],
  neighborhood_id: [0, 1, 1.5, -1],
  operation_type: ["sale", "rent", "swap"],
  status: ["available", "under_offer", "sold", "rented", "archived", "lost"],
  price_eur: [-0.01, 0, 0.5, 1e9, Infinity],
  price_bgn: [-0.01, 0, 0.5],
  area_sqm: [-0.01, 0, 85.5],
  rooms: [-1, 0, 1, 2.5, 500],
  bedrooms: [-1, 0, 1, 2.5],
  bathrooms: [-1, 0, 1, 2.5],
  floor: [-5, -1, 0, 1, 2.5, 101],
  year_built: [1799, 1800, 2025, YEAR, YEAR + 1, 1990.5],
  latitude: [-200, 0, 42.4],
  longitude: [-200, 0, 25.6],
  total_floors: [0, "много", 101],
  title_en: ["", 5],
};

describe("propertyApiSchema", () => {
  it("accepts and refuses exactly what AdminPropertySchema does, with the same data and messages", () => {
    const bodies = Object.entries(CANDIDATES).flatMap(([name, values]) =>
      [...values, ...WRONG].map((value) => ({ ...MINIMAL, [name]: value }))
    );
    const outcome = (result: ReturnType<typeof AdminPropertySchema.safeParse>) =>
      result.success ? result.data : result.error.issues;

    expect(bodies.length).toBeGreaterThan(150);
    for (const body of [MINIMAL, {}, null, "text", [], ...bodies]) {
      expect(outcome(propertyApiSchema.safeParse(body))).toEqual(outcome(AdminPropertySchema.safeParse(body)));
    }
  });
});

describe("parsePropertyInput", () => {
  it("refuses a bad body and says what is wrong", () => {
    expect(() => parsePropertyInput({ ...MINIMAL, floor: -1 })).toThrow(
      expect.objectContaining({
        kind: "validation",
        message: "Невалидни данни",
        details: [expect.objectContaining({ path: ["floor"] })],
      })
    );
  });

  it("takes the English texts and the number of floors unchecked, and stores empty ones as nothing", () => {
    expect(parsePropertyInput({ ...MINIMAL, title_en: "House", description_en: "x", total_floors: 500 }).data).toEqual({
      ...MINIMAL,
      title_en: "House",
      description_en: "x",
      total_floors: 500,
    });
    expect(parsePropertyInput({ ...MINIMAL, title_en: "", total_floors: 0 }).data).toEqual({
      ...MINIMAL,
      title_en: null,
      description_en: null,
      total_floors: null,
    });
  });

  it("leaves out what it doesn't know", () => {
    expect(parsePropertyInput({ ...MINIMAL, is_featured: true }).data).not.toHaveProperty("is_featured");
  });

  it.each([
    ["missing", {}, {}],
    ["a list", { features: [1, 2] }, { featureIds: [1, 2] }],
    ["empty", { features: [] }, { featureIds: [] }],
    ["no list", { features: null }, { featureIds: [] }],
  ])("features: %s", (_, body, expected) => {
    const { data: _data, ...rest } = parsePropertyInput({ ...MINIMAL, ...body });

    expect(rest).toEqual(expected);
  });
});
