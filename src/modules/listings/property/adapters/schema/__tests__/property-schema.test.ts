// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createPropertySchema } from "../property-schema";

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

/** The messages for a property with these values changed, by field. */
const problems = (changes: Record<string, unknown>) =>
  Object.fromEntries(
    (createPropertySchema(2026).safeParse({ ...VALID, ...changes }).error?.issues ?? []).map((issue) => [
      issue.path[0],
      issue.message,
    ])
  );
const text = (length: number) => "я".repeat(length);

describe("the property schema", () => {
  it("accepts a property with only the required values, and keeps the values as they are", () => {
    expect(createPropertySchema(2026).parse(VALID)).toEqual(VALID);
    const full = { ...VALID, title_en: "House", floor: -1, rooms: NaN, latitude: 42.4, longitude: -25.6, features: [1, 2] };
    expect(createPropertySchema(2026).parse(full)).toEqual(full);
  });

  it("accepts every optional value as empty (NaN), missing or null", () => {
    const optional = ["price_bgn", "area_sqm", "rooms", "bedrooms", "bathrooms", "floor", "total_floors", "year_built", "latitude", "longitude"];
    for (const empty of [NaN, undefined, null]) {
      expect(problems(Object.fromEntries(optional.map((name) => [name, empty])))).toEqual({});
    }
    expect(problems({ title_en: null, description_en: null, features: undefined })).toEqual({});
  });

  it("asks for a price, a category and a neighborhood", () => {
    const asked = { price_eur: "Въведете цена", category_id: "Изберете тип имот", neighborhood_id: "Изберете квартал" };
    for (const empty of [NaN, null, undefined]) {
      expect(problems({ price_eur: empty, category_id: empty, neighborhood_id: empty })).toEqual(asked);
    }
    for (const wrong of [0, -1, 1.5]) {
      expect(problems({ category_id: wrong, neighborhood_id: wrong })).toEqual({
        category_id: asked.category_id,
        neighborhood_id: asked.neighborhood_id,
      });
    }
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

  it("checks the price and the area", () => {
    expect(problems({ price_eur: 0.99, area_sqm: -0.01 })).toEqual({
      price_eur: "Цената трябва да е поне 1 EUR",
      area_sqm: "Площта не може да е отрицателна",
    });
    expect(problems({ price_eur: 1, area_sqm: 0 })).toEqual({});
  });

  it.each([
    ["rooms", 21],
    ["bedrooms", 11],
    ["bathrooms", 11],
    ["floor", 101],
    ["total_floors", 101],
    ["year_built", 2027],
  ])("applies the rule of %s", (name, tooHigh) => {
    expect(problems({ [name]: tooHigh })[name]).toMatch(/ трябва да е между /);
    expect(problems({ [name]: tooHigh - 1 })).toEqual({});
    expect(problems({ [name]: 2.5 })).toEqual({ [name]: "Въведете цяло число" });
  });

  it("accepts only the known operations and statuses, and feature ids", () => {
    for (const operation_type of ["sale", "rent"]) expect(problems({ operation_type })).toEqual({});
    for (const status of ["available", "under_offer", "sold", "rented", "archived"]) expect(problems({ status })).toEqual({});
    expect(Object.keys(problems({ operation_type: "swap", status: "lost", features: [1.5] }))).toEqual([
      "operation_type",
      "status",
      "features",
    ]);
    for (const features of [[0], "1", null]) expect(problems({ features })).toHaveProperty("features");
  });
});
