export interface FeatureGroup<Feature> {
  /** The category key its features share. */
  key: string;
  label: string;
  features: Feature[];
}

/** The features by category, in the order of the given categories. A category without features has no group. */
export const groupFeatures = <Feature extends { category: string }>(
  features: readonly Feature[],
  categories: readonly { key: string; label: string }[]
): FeatureGroup<Feature>[] =>
  categories
    .map((category) => ({ ...category, features: features.filter((feature) => feature.category === category.key) }))
    .filter((group) => group.features.length > 0);
