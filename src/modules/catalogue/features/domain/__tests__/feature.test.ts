// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  EMPTY_FEATURE_DRAFT,
  FEATURE_CATEGORIES,
  FEATURE_CATEGORY_LABELS,
  FEATURE_MESSAGES,
  featureToDraft,
  validateFeatureDraft,
  type Feature,
  type FeatureDraft,
} from "..";

const draft = (overrides: Partial<FeatureDraft> = {}): FeatureDraft => ({
  ...EMPTY_FEATURE_DRAFT,
  name_bg: "Гараж",
  ...overrides,
});

const PARKING: Feature = {
  id: 1,
  name_bg: "Паркинг",
  name_en: "Parking",
  category: "exterior",
  icon: "car",
  is_active: false,
  sort_order: 7,
  created_at: "2026-01-03T00:00:00Z",
};

describe("feature categories", () => {
  it("lists the five categories with their Bulgarian labels, in display order", () => {
    expect(FEATURE_CATEGORIES.map((category) => [category, FEATURE_CATEGORY_LABELS[category]])).toEqual([
      ["interior", "Интериор"],
      ["exterior", "Екстериор"],
      ["building", "Сграда"],
      ["location", "Локация"],
      ["buildingType", "Тип сграда"],
    ]);
  });

  it("has a message for an unknown category", () => {
    expect(FEATURE_MESSAGES.categoryInvalid).toBe("Невалидна категория");
  });
});

describe("feature draft", () => {
  it("starts empty, active, in the interior category, with sort order 0", () => {
    expect(EMPTY_FEATURE_DRAFT).toEqual({
      name_bg: "",
      name_en: "",
      category: "interior",
      icon: "",
      is_active: true,
      sort_order: 0,
    });
  });

  it("is filled from a stored feature, without its id and creation date", () => {
    expect(featureToDraft(PARKING)).toEqual({
      name_bg: "Паркинг",
      name_en: "Parking",
      category: "exterior",
      icon: "car",
      is_active: false,
      sort_order: 7,
    });
  });

  it.each([
    ["null", null],
    ["missing", undefined],
  ])("turns a %s English name and icon into empty text", (_label, value) => {
    expect(featureToDraft({ ...PARKING, name_en: value, icon: value })).toMatchObject({ name_en: "", icon: "" });
  });
});

describe("validateFeatureDraft", () => {
  it("accepts a draft with only a Bulgarian name", () => {
    expect(validateFeatureDraft(draft())).toEqual({});
  });

  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
  ])("requires a Bulgarian name (%s)", (_label, name_bg) => {
    expect(validateFeatureDraft(draft({ name_bg }))).toEqual({ name_bg: "Българското име е задължително" });
  });

  it("accepts a Bulgarian name of exactly 100 characters", () => {
    expect(validateFeatureDraft(draft({ name_bg: "а".repeat(100) }))).toEqual({});
  });

  it("rejects a Bulgarian name of 101 characters", () => {
    expect(validateFeatureDraft(draft({ name_bg: "а".repeat(101) }))).toEqual({
      name_bg: "Българското име не може да бъде повече от 100 символа",
    });
  });

  it("quirk: surrounding spaces count towards the 100 characters", () => {
    expect(validateFeatureDraft(draft({ name_bg: ` ${"а".repeat(99)} ` }))).toEqual({
      name_bg: "Българското име не може да бъде повече от 100 символа",
    });
  });

  it("rejects a negative sort order", () => {
    expect(validateFeatureDraft(draft({ sort_order: -1 }))).toEqual({
      sort_order: "Сортиращият ред не може да бъде отрицателен",
    });
  });

  it("reports every invalid field at once", () => {
    expect(validateFeatureDraft(draft({ name_bg: "", sort_order: -1 }))).toEqual({
      name_bg: "Българското име е задължително",
      sort_order: "Сортиращият ред не може да бъде отрицателен",
    });
  });
});
