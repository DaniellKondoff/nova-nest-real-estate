/** The five groups a feature can belong to, in the order the admin sees them. */
export const FEATURE_CATEGORIES = ["interior", "exterior", "building", "location", "buildingType"] as const;

export type FeatureCategory = (typeof FEATURE_CATEGORIES)[number];

export const FEATURE_CATEGORY_LABELS: Readonly<Record<FeatureCategory, string>> = {
  interior: "Интериор",
  exterior: "Екстериор",
  building: "Сграда",
  location: "Локация",
  buildingType: "Тип сграда",
};
