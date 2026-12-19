import {
  FEATURE_CATEGORIES,
  type Feature,
  type FeatureCategory,
} from "@/modules/catalogue/features/domain";

export type FeatureSortField = "name_bg" | "category" | "sort_order" | "created_at";
export type SortDirection = "asc" | "desc";

/** What the admin picked in the toolbar above the list. */
export interface FeatureListQuery {
  category: FeatureCategory | "all";
  sortBy: FeatureSortField;
  direction: SortDirection;
}

/** The server's own order, without a filter. */
export const DEFAULT_FEATURE_LIST_QUERY: Readonly<FeatureListQuery> = {
  category: "all",
  sortBy: "sort_order",
  direction: "asc",
};

export const isDefaultFeatureListQuery = ({ category, sortBy, direction }: FeatureListQuery) =>
  category === DEFAULT_FEATURE_LIST_QUERY.category &&
  sortBy === DEFAULT_FEATURE_LIST_QUERY.sortBy &&
  direction === DEFAULT_FEATURE_LIST_QUERY.direction;

export interface FeatureListView {
  /** The features to show, filtered and sorted. */
  items: Feature[];
  /** How many features each category has, ignoring the filter. */
  countByCategory: Record<FeatureCategory, number>;
}

/** The category sorts by its internal key, not by its Bulgarian label. */
const SORT_KEYS: Record<FeatureSortField, (feature: Feature) => string | number> = {
  name_bg: (feature) => feature.name_bg.toLowerCase(),
  category: (feature) => feature.category,
  sort_order: (feature) => feature.sort_order,
  created_at: (feature) => new Date(feature.created_at).getTime(),
};

const compare = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);

/** Features that tie keep the order they came in, in both directions. The given list is not changed. */
export function buildFeatureListView(features: readonly Feature[], query: FeatureListQuery): FeatureListView {
  const sortKey = SORT_KEYS[query.sortBy];

  const items = features
    .filter((feature) => query.category === "all" || feature.category === query.category)
    .sort((a, b) =>
      query.direction === "asc" ? compare(sortKey(a), sortKey(b)) : compare(sortKey(b), sortKey(a))
    );

  const countByCategory = Object.fromEntries(
    FEATURE_CATEGORIES.map((category) => [
      category,
      features.filter((feature) => feature.category === category).length,
    ])
  ) as Record<FeatureCategory, number>;

  return { items, countByCategory };
}
