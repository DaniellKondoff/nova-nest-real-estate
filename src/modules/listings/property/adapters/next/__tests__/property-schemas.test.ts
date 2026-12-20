// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parsePropertyInput } from "../property-schemas";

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
const NOTHING = { title_en: null, description_en: null, total_floors: null };

describe("parsePropertyInput", () => {
  it("refuses a bad body and says what is wrong where", () => {
    expect(() => parsePropertyInput({ ...VALID, floor: 101 })).toThrow(
      expect.objectContaining({
        kind: "validation",
        message: "Невалидни данни",
        details: [expect.objectContaining({ path: ["floor"], message: "Етажът трябва да е между -5 и 100" })],
      })
    );
    for (const body of [null, "text", {}]) {
      expect(() => parsePropertyInput(body)).toThrow(expect.objectContaining({ kind: "validation" }));
    }
  });

  it("accepts a basement, and a building from this year but not from the next", () => {
    const year = new Date().getFullYear();

    expect(parsePropertyInput({ ...VALID, floor: -1, year_built: year }).data).toMatchObject({ floor: -1, year_built: year });
    expect(() => parsePropertyInput({ ...VALID, year_built: year + 1 })).toThrow("Невалидни данни");
  });

  it("stores empty English texts and a missing number of floors as nothing, and leaves other missing values out", () => {
    expect(parsePropertyInput(VALID).data).toEqual({ ...VALID, ...NOTHING });
    expect(parsePropertyInput({ ...VALID, title_en: "", description_en: "" }).data).toEqual({ ...VALID, ...NOTHING });
    expect(parsePropertyInput({ ...VALID, title_en: "House", description_en: "x", total_floors: 2 }).data).toEqual({
      ...VALID,
      title_en: "House",
      description_en: "x",
      total_floors: 2,
    });
  });

  it("drops what it doesn't know", () => {
    expect(parsePropertyInput({ ...VALID, is_featured: true }).data).not.toHaveProperty("is_featured");
  });

  it("gives the features apart, when the request mentions them", () => {
    expect(parsePropertyInput(VALID).featureIds).toBeUndefined();
    expect(parsePropertyInput({ ...VALID, features: [] }).featureIds).toEqual([]);
    expect(parsePropertyInput({ ...VALID, features: [1, 2] })).toMatchObject({ featureIds: [1, 2] });
    expect(parsePropertyInput({ ...VALID, features: [1, 2] }).data).not.toHaveProperty("features");
  });
});
