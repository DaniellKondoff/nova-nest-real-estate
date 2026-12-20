// @vitest-environment node
import { describe, expect, it } from "vitest";
import { propertyFormSchema } from "../property-form-schema";

const VALID = {
  title_bg: "Къща с двор",
  description_bg: "Двуетажна къща с голям двор.",
  address_bg: "ул. Бор 3",
  price_eur: 180000,
  operation_type: "sale",
  status: "available",
  category_id: 4,
  neighborhood_id: 2,
};

/** The messages for a draft with these values changed, by field. */
const problems = (changes: Record<string, unknown>) =>
  Object.fromEntries(
    (propertyFormSchema.safeParse({ ...VALID, ...changes }).error?.issues ?? []).map((issue) => [issue.path[0], issue.message])
  );
const text = (length: number) => "я".repeat(length);

describe("the form's schema", () => {
  it("accepts a draft with only the required values, and keeps them as they are", () => {
    expect(propertyFormSchema.parse(VALID)).toEqual(VALID);
  });

  it("accepts every optional number as empty (NaN), missing or null", () => {
    const optional = ["price_bgn", "area_sqm", "rooms", "bedrooms", "bathrooms", "floor", "total_floors", "year_built", "latitude", "longitude"];
    for (const empty of [NaN, undefined, null]) {
      expect(problems(Object.fromEntries(optional.map((name) => [name, empty])))).toEqual({});
    }
  });

  it("quirk: accepts an empty price, category and neighborhood", () => {
    expect(problems({ price_eur: NaN, category_id: NaN, neighborhood_id: NaN })).toEqual({});
  });

  it.each([
    ["title_bg", 3, "Въведете заглавие."],
    ["description_bg", 20, "Минимум 20 символа"],
    ["address_bg", 3, "Въведете адрес"],
  ])("%s has at least %i characters", (name, min, message) => {
    expect(problems({ [name]: text(min - 1) })).toEqual({ [name]: message });
    expect(problems({ [name]: text(min) })).toEqual({});
  });

  it.each([
    ["title_bg", 200],
    ["title_en", 200],
    ["description_bg", 5000],
    ["description_en", 5000],
  ])("%s has at most %i characters", (name, max) => {
    expect(problems({ [name]: text(max + 1) })).toEqual({ [name]: `Максимум ${max} символа` });
    expect(problems({ [name]: text(max) })).toEqual({});
  });

  it("the English texts may be missing", () => {
    expect(problems({ title_en: null, description_en: null })).toEqual({});
  });

  it("checks the price and the chosen category and neighborhood", () => {
    expect(problems({ price_eur: 0.99, category_id: 0, neighborhood_id: -1 })).toEqual({
      price_eur: "Цената трябва да е поне 1 EUR",
      category_id: "Изберете тип имот",
      neighborhood_id: "Изберете квартал",
    });
    expect(problems({ price_eur: 1, category_id: 1, neighborhood_id: 1 })).toEqual({});
  });

  it("refuses a negative area and price in leva, and accepts 0", () => {
    expect(Object.keys(problems({ area_sqm: -0.01, price_bgn: -0.01 }))).toEqual(["price_bgn", "area_sqm"]);
    expect(problems({ area_sqm: 0, price_bgn: 0 })).toEqual({});
  });

  it.each(["rooms", "bedrooms", "bathrooms", "floor", "total_floors", "year_built"])(
    "quirk: %s must be whole, said in English, and has no limits here",
    (name) => {
      expect(problems({ [name]: 2.5 })).toEqual({ [name]: "Invalid input" });
      expect(problems({ [name]: -1000 })).toEqual({});
    }
  );

  it("accepts only the known operations and statuses", () => {
    for (const operation_type of ["sale", "rent"]) expect(problems({ operation_type })).toEqual({});
    for (const status of ["available", "under_offer", "sold", "rented", "archived"]) expect(problems({ status })).toEqual({});
    expect(Object.keys(problems({ operation_type: "swap", status: "lost" }))).toEqual(["operation_type", "status"]);
  });

  it("takes coordinates and feature ids", () => {
    const draft = { ...VALID, latitude: 42.4, longitude: -25.6, features: [1, 2] };

    expect(propertyFormSchema.parse(draft)).toEqual(draft);
  });
});
