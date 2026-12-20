/** Headings of the feature groups. A group without one shows its key. */
const FEATURE_GROUP_LABELS: Readonly<Record<string, string>> = {
  interior: "Интериор",
  exterior: "Екстериор",
  building: "Сграда",
  location: "Локация",
};

export interface FeatureGroup<Feature> {
  /** The category key its features share. */
  key: string;
  label: string;
  features: Feature[];
}

/** The features by category. A group takes the place of its first feature in the list. */
export function groupFeatures<Feature extends { category: string }>(features: readonly Feature[]): FeatureGroup<Feature>[] {
  const groups = new Map<string, FeatureGroup<Feature>>();
  for (const feature of features) {
    const key = feature.category;
    const group = groups.get(key) ?? { key, label: FEATURE_GROUP_LABELS[key] ?? key, features: [] };
    group.features.push(feature);
    groups.set(key, group);
  }
  return [...groups.values()];
}
