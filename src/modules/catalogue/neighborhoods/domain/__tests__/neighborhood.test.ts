// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  EMPTY_NEIGHBORHOOD_DRAFT,
  neighborhoodToDraft,
  suggestNeighborhoodSlug,
  toNeighborhoodBody,
  validateNeighborhoodDraft,
  type Neighborhood,
  type NeighborhoodDraft,
} from "..";

const draft = (overrides: Partial<NeighborhoodDraft> = {}): NeighborhoodDraft => ({
  ...EMPTY_NEIGHBORHOOD_DRAFT,
  name_bg: "Казански",
  name_en: "Kazanski",
  slug: "kazanski",
  ...overrides,
});

const CENTER: Neighborhood = {
  id: 3,
  name_bg: "Център",
  name_en: "Center",
  slug: "center",
  description: "Сърцето на града",
  center_lat: 42.42583,
  center_lng: 25.63452,
  amenities: { parks: 2 },
  transport_info: ["1", "2"],
  seo_title: "Имоти в Център",
  seo_description: "Апартаменти в центъра",
  seo_keywords: "център, имоти",
};

const CENTER_DRAFT: NeighborhoodDraft = {
  name_bg: "Център",
  name_en: "Center",
  slug: "center",
  description: "Сърцето на града",
  center_lat: "42.42583",
  center_lng: "25.63452",
  seo_title: "Имоти в Център",
  seo_description: "Апартаменти в центъра",
  seo_keywords: "център, имоти",
};

describe("neighborhood draft", () => {
  it("starts with every field empty", () => {
    expect(EMPTY_NEIGHBORHOOD_DRAFT).toEqual({
      name_bg: "",
      name_en: "",
      slug: "",
      description: "",
      center_lat: "",
      center_lng: "",
      seo_title: "",
      seo_description: "",
      seo_keywords: "",
    });
  });

  it("is filled from a stored neighborhood, without its id, amenities and transport info", () => {
    expect(neighborhoodToDraft(CENTER)).toEqual(CENTER_DRAFT);
  });

  it.each([
    ["null", null],
    ["missing", undefined],
  ])("turns %s details into empty text", (_label, value) => {
    const stored: Neighborhood = {
      id: 1,
      name_bg: "Лозенец",
      slug: "lozenets",
      name_en: value,
      description: value,
      center_lat: value,
      center_lng: value,
      seo_title: value,
      seo_description: value,
      seo_keywords: value,
    };

    expect(neighborhoodToDraft(stored)).toEqual({ ...EMPTY_NEIGHBORHOOD_DRAFT, name_bg: "Лозенец", slug: "lozenets" });
  });

  it("quirk: shows a stored coordinate of 0 as 0, although the table shows a dash", () => {
    expect(neighborhoodToDraft({ ...CENTER, center_lat: 0, center_lng: 0 })).toMatchObject({
      center_lat: "0",
      center_lng: "0",
    });
  });
});

describe("validateNeighborhoodDraft", () => {
  it("accepts a draft with only both names and a slug, with no field in the result", () => {
    expect(validateNeighborhoodDraft(draft())).toStrictEqual({});
  });

  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
  ])("requires both names (%s)", (_label, name) => {
    expect(validateNeighborhoodDraft(draft({ name_bg: name, name_en: name }))).toEqual({
      name_bg: "Българското име е задължително",
      name_en: "Английското име е задължително",
    });
  });

  it("accepts names of exactly 100 characters", () => {
    expect(validateNeighborhoodDraft(draft({ name_bg: "а".repeat(100), name_en: "a".repeat(100) }))).toEqual({});
  });

  it("rejects names of 101 characters", () => {
    expect(validateNeighborhoodDraft(draft({ name_bg: "а".repeat(101), name_en: "a".repeat(101) }))).toEqual({
      name_bg: "Българското име не може да бъде повече от 100 символа",
      name_en: "Английското име не може да бъде повече от 100 символа",
    });
  });

  it("requires a slug", () => {
    expect(validateNeighborhoodDraft(draft({ slug: "" }))).toEqual({ slug: "Slug е задължителен" });
  });

  it("rejects a slug in Cyrillic", () => {
    expect(validateNeighborhoodDraft(draft({ slug: "казански" }))).toEqual({
      slug: "Slug може да съдържа само малки букви, цифри и тирета",
    });
  });

  it("reports names, slug and coordinates at once", () => {
    const errors = validateNeighborhoodDraft({ ...EMPTY_NEIGHBORHOOD_DRAFT, center_lat: "91", center_lng: "25" });

    expect(errors).toEqual({
      name_bg: "Българското име е задължително",
      name_en: "Английското име е задължително",
      slug: "Slug е задължителен",
      center_lat: "Невалидна ширина (трябва да бъде между -90 и 90)",
    });
  });
});

describe("toNeighborhoodBody", () => {
  /** What the API receives: undefined fields are dropped from the JSON. */
  const sent = (from: NeighborhoodDraft) => JSON.parse(JSON.stringify(toNeighborhoodBody(from)));

  it("sends every filled-in field, with the coordinates as numbers", () => {
    expect(sent(CENTER_DRAFT)).toEqual({ ...CENTER_DRAFT, center_lat: 42.42583, center_lng: 25.63452 });
  });

  it("quirk: leaves out emptied optional fields, so an edit can't clear them", () => {
    const cleared = draft({
      description: "",
      center_lat: "",
      center_lng: "",
      seo_title: "",
      seo_description: "",
      seo_keywords: "",
    });

    expect(sent(cleared)).toEqual({ name_bg: "Казански", name_en: "Kazanski", slug: "kazanski" });
  });

  it("sends no coordinates when only one is filled in", () => {
    expect(sent(draft({ center_lat: "42.4258" }))).toEqual({
      name_bg: "Казански",
      name_en: "Kazanski",
      slug: "kazanski",
    });
  });

  it("quirk: keeps the spaces around the names", () => {
    expect(sent(draft({ name_bg: " Казански ", name_en: " Kazanski " }))).toMatchObject({
      name_bg: " Казански ",
      name_en: " Kazanski ",
    });
  });
});

describe("suggestNeighborhoodSlug", () => {
  it("makes a slug from the English name", () => {
    expect(suggestNeighborhoodSlug("Tri Chuchura 2")).toBe("tri-chuchura-2");
  });

  it("quirk: is empty for a name in Cyrillic", () => {
    expect(suggestNeighborhoodSlug("Самара")).toBe("");
  });
});
