// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Feature } from "@/modules/catalogue/features/domain";
import {
  buildFeatureListView,
  DEFAULT_FEATURE_LIST_QUERY,
  isDefaultFeatureListQuery,
  type FeatureListQuery,
} from "..";

const feature = (overrides: Partial<Feature> & Pick<Feature, "id" | "name_bg">): Feature => ({
  category: "interior",
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01T00:00:00+00:00",
  ...overrides,
});

const PARKING = feature({
  id: 1,
  name_bg: "Паркинг",
  category: "exterior",
  sort_order: 10,
  created_at: "2026-01-03T00:00:00+00:00",
});
const ELEVATOR = feature({
  id: 2,
  name_bg: "Асансьор",
  category: "building",
  sort_order: 2,
  created_at: "2026-01-01T00:00:00+00:00",
});
const AIRCON = feature({
  id: 3,
  name_bg: "климатик",
  category: "interior",
  sort_order: 3,
  created_at: "2026-01-02T00:00:00+00:00",
});
const BRICK = feature({
  id: 4,
  name_bg: "Тухла",
  category: "buildingType",
  sort_order: 4,
  created_at: "2026-01-04T00:00:00+00:00",
});
const GARDEN = feature({
  id: 5,
  name_bg: "Градина",
  category: "exterior",
  sort_order: 10,
  created_at: "2026-01-03T00:00:00+00:00",
});
const ALL = [PARKING, ELEVATOR, AIRCON, BRICK, GARDEN];

const view = (query: Partial<FeatureListQuery> = {}, features: readonly Feature[] = ALL) =>
  buildFeatureListView(features, { category: "all", sortBy: "sort_order", direction: "asc", ...query });

const names = (query: Partial<FeatureListQuery>, features?: readonly Feature[]) =>
  view(query, features).items.map((item) => item.name_bg);

describe("buildFeatureListView – filter", () => {
  it("shows every feature for 'all'", () => {
    expect(view({ category: "all" }).items).toHaveLength(5);
  });

  it("shows only the features of the chosen category", () => {
    expect(names({ category: "exterior" })).toEqual(["Паркинг", "Градина"]);
  });

  it("is empty when the category has no features", () => {
    expect(names({ category: "location" })).toEqual([]);
  });
});

describe("buildFeatureListView – sort", () => {
  it("sorts by sort order as numbers, not as text", () => {
    expect(names({ sortBy: "sort_order" })).toEqual(["Асансьор", "климатик", "Тухла", "Паркинг", "Градина"]);
  });

  it("sorts by Bulgarian name, ignoring case", () => {
    expect(names({ sortBy: "name_bg" })).toEqual(["Асансьор", "Градина", "климатик", "Паркинг", "Тухла"]);
  });

  it("quirk: sorts by the internal category key, not by the Bulgarian label", () => {
    expect(names({ sortBy: "category" })).toEqual(["Асансьор", "Тухла", "Паркинг", "Градина", "климатик"]);
  });

  it("sorts by the moment of creation, also across time zones", () => {
    const earlier = feature({ id: 6, name_bg: "По-рано", created_at: "2026-01-01T12:00:00+02:00" });
    const later = feature({ id: 7, name_bg: "По-късно", created_at: "2026-01-01T11:00:00+00:00" });

    expect(names({ sortBy: "created_at" }, [later, earlier])).toEqual(["По-рано", "По-късно"]);
  });

  it("reverses the order for 'desc', but ties stay in the given order", () => {
    expect(names({ sortBy: "sort_order", direction: "desc" })).toEqual([
      "Паркинг",
      "Градина",
      "Тухла",
      "климатик",
      "Асансьор",
    ]);
  });

  it("leaves the given list unchanged", () => {
    const features = Object.freeze([...ALL]);

    view({ sortBy: "name_bg" }, features);

    expect(features).toEqual(ALL);
  });
});

describe("buildFeatureListView – counts", () => {
  it("counts every category, also the empty ones, whatever the filter is", () => {
    expect(view({ category: "building" }).countByCategory).toEqual({
      interior: 1,
      exterior: 2,
      building: 1,
      location: 0,
      buildingType: 1,
    });
  });
});

describe("isDefaultFeatureListQuery", () => {
  it("is true for no filter, by sort order, ascending", () => {
    expect(isDefaultFeatureListQuery({ category: "all", sortBy: "sort_order", direction: "asc" })).toBe(true);
  });

  it.each([{ category: "building" }, { sortBy: "name_bg" }, { direction: "desc" }] as const)(
    "is false when only one part differs: %o",
    (change) => {
      expect(isDefaultFeatureListQuery({ ...DEFAULT_FEATURE_LIST_QUERY, ...change })).toBe(false);
    }
  );
});
