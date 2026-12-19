// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  categoryToDraft,
  EMPTY_CATEGORY_DRAFT,
  suggestCategorySlug,
  validateCategoryDraft,
  type Category,
  type CategoryDraft,
} from "..";

const draft = (overrides: Partial<CategoryDraft> = {}): CategoryDraft => ({
  ...EMPTY_CATEGORY_DRAFT,
  name_bg: "Гаражи",
  slug: "garazhi",
  ...overrides,
});

const APARTMENTS: Category = {
  id: 1,
  name_bg: "Апартаменти",
  name_en: "Apartments",
  slug: "apartamenti",
  icon: "home",
  is_active: false,
  sort_order: 2,
  created_at: "2026-01-03T00:00:00Z",
};

describe("category draft", () => {
  it("starts empty and active", () => {
    expect(EMPTY_CATEGORY_DRAFT).toEqual({ name_bg: "", name_en: "", slug: "", icon: "", is_active: true });
  });

  it("is filled from a stored category, without its id, sort order and creation date", () => {
    expect(categoryToDraft(APARTMENTS)).toEqual({
      name_bg: "Апартаменти",
      name_en: "Apartments",
      slug: "apartamenti",
      icon: "home",
      is_active: false,
    });
  });

  it.each([
    ["null", null],
    ["missing", undefined],
  ])("turns a %s English name and icon into empty text", (_label, value) => {
    expect(categoryToDraft({ ...APARTMENTS, name_en: value, icon: value })).toMatchObject({ name_en: "", icon: "" });
  });
});

describe("validateCategoryDraft", () => {
  it("accepts a draft with only a Bulgarian name and a slug, with no field in the result", () => {
    expect(validateCategoryDraft(draft())).toStrictEqual({});
  });

  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
  ])("requires a Bulgarian name (%s)", (_label, name_bg) => {
    expect(validateCategoryDraft(draft({ name_bg }))).toEqual({ name_bg: "Българското име е задължително" });
  });

  it("accepts a Bulgarian name of exactly 50 characters", () => {
    expect(validateCategoryDraft(draft({ name_bg: "а".repeat(50) }))).toEqual({});
  });

  it("rejects a Bulgarian name of 51 characters", () => {
    expect(validateCategoryDraft(draft({ name_bg: "а".repeat(51) }))).toEqual({
      name_bg: "Българското име не може да бъде повече от 50 символа",
    });
  });

  it("requires a slug", () => {
    expect(validateCategoryDraft(draft({ slug: "" }))).toEqual({ slug: "Slug е задължителен" });
  });

  it("rejects a slug in Cyrillic", () => {
    expect(validateCategoryDraft(draft({ slug: "гаражи" }))).toEqual({
      slug: "Slug може да съдържа само малки букви, цифри и тирета",
    });
  });

  it("reports every invalid field at once", () => {
    expect(validateCategoryDraft(draft({ name_bg: "", slug: "" }))).toEqual({
      name_bg: "Българското име е задължително",
      slug: "Slug е задължителен",
    });
  });
});

describe("suggestCategorySlug", () => {
  it("is empty for an empty name", () => {
    expect(suggestCategorySlug("")).toBe("");
  });

  it("makes a Latin name lowercase and joins its words with hyphens", () => {
    expect(suggestCategorySlug("Studio 24")).toBe("studio-24");
  });

  it("drops punctuation and merges the spaces around it into one hyphen", () => {
    expect(suggestCategorySlug("Loft   & (Studio)!")).toBe("loft-studio");
  });

  it("quirk: keeps Cyrillic letters, which validateSlug then rejects", () => {
    expect(suggestCategorySlug("Апартаменти")).toBe("апартаменти");
  });

  it("quirk: turns spaces around the name into hyphens", () => {
    expect(suggestCategorySlug("  Loft ")).toBe("-loft-");
  });

  it("quirk: drops a hyphen, so the words run together", () => {
    expect(suggestCategorySlug("Co-working")).toBe("coworking");
  });
});
