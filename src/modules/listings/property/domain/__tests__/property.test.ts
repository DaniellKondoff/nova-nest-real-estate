// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  EMPTY_PROPERTY_DRAFT,
  checkLayoutValue,
  isPlotCategory,
  layoutFields,
  propertyToDraft,
  type Property,
} from "..";

const HOUSE: Property = {
  id: 7,
  title_bg: "Къща с двор",
  title_en: "House",
  description_bg: "Двуетажна къща с голям двор.",
  description_en: "A two-storey house.",
  address_bg: "ул. Бор 3",
  price_eur: 180000,
  price_bgn: 352050,
  operation_type: "rent",
  status: "under_offer",
  category_id: 4,
  neighborhood_id: 2,
  area_sqm: 210.5,
  rooms: 6,
  bedrooms: 4,
  bathrooms: 2,
  floor: 1,
  total_floors: 2,
  year_built: 1998,
  latitude: 42.4,
  longitude: 25.6,
};
const NUMBERS = [
  "price_eur",
  "price_bgn",
  "area_sqm",
  "rooms",
  "bedrooms",
  "bathrooms",
  "floor",
  "total_floors",
  "year_built",
  "latitude",
  "longitude",
] as const;

describe("property draft", () => {
  it("a new property is for sale, available and without features", () => {
    expect(EMPTY_PROPERTY_DRAFT).toEqual({ operation_type: "sale", status: "available", features: [] });
  });

  it("takes every stored value, and the features by id", () => {
    const { id: _, ...values } = HOUSE;

    expect(propertyToDraft(HOUSE, [12, 15])).toEqual({ ...values, features: [12, 15] });
  });

  it("shows missing texts as empty ones", () => {
    const draft = propertyToDraft({ ...HOUSE, title_en: null, description_bg: null, description_en: null, address_bg: null }, []);

    expect(draft).toMatchObject({ title_en: "", description_bg: "", description_en: "", address_bg: "" });
  });

  it("keeps a stored 0, and shows a missing number as an empty field", () => {
    const all = (value: number | null) => Object.fromEntries(NUMBERS.map((name) => [name, value]));
    const zeros = propertyToDraft({ ...HOUSE, ...all(0) }, []);
    const missing = propertyToDraft({ ...HOUSE, ...all(null) }, []);

    for (const name of NUMBERS) {
      expect(zeros[name]).toBe(0);
      expect(missing[name]).toBeUndefined();
    }
  });
});

describe("layout fields", () => {
  it("have an order, labels, limits and examples; the last year is the current one", () => {
    expect(layoutFields(2031).map(({ name, label, min, max, placeholder }) => [name, label, min, max, placeholder])).toEqual([
      ["rooms", "Брой стаи", 1, 20, "3"],
      ["bedrooms", "Спални", 0, 10, "2"],
      ["bathrooms", "Бани", 0, 10, "1"],
      ["floor", "Етаж", -5, 100, "3"],
      ["total_floors", "Общо етажи", 1, 100, "6"],
      ["year_built", "Година на строителство", 1800, 2031, "2010"],
    ]);
  });

  it.each([
    ["rooms", "Брой стаи трябва да е между 1 и 20"],
    ["bedrooms", "Брой спални трябва да е между 0 и 10"],
    ["bathrooms", "Брой бани трябва да е между 0 и 10"],
    ["floor", "Етажът трябва да е между -5 и 100"],
    ["total_floors", "Общо етажи трябва да е между 1 и 100"],
    ["year_built", "Година на строителство трябва да е между 1800 и 2026"],
  ])("%s accepts whole numbers inside its limits only", (name, outOfRange) => {
    const field = layoutFields(2026).find((candidate) => candidate.name === name)!;

    expect([field.min - 1, field.min, field.max, field.max + 1].map((value) => checkLayoutValue(field, value))).toEqual([
      outOfRange,
      null,
      null,
      outOfRange,
    ]);
    expect(checkLayoutValue(field, field.min + 0.5)).toBe("Въведете цяло число");
  });
});

describe("isPlotCategory", () => {
  it("quirk: knows a plot by its Bulgarian name only", () => {
    expect(["Парцел", "Парцели", "Апартамент", "парцел"].map((name_bg) => isPlotCategory({ name_bg }))).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(isPlotCategory(undefined)).toBe(false);
  });
});
