import type { FeatureCategory } from "./feature-category";

/** A property feature ("характеристика"), as the admin API returns it. */
export interface Feature {
  id: number;
  name_bg: string;
  name_en?: string | null;
  category: FeatureCategory;
  icon?: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

/** What the admin edits in the form. Empty optional texts are "". */
export interface FeatureDraft {
  name_bg: string;
  name_en: string;
  category: FeatureCategory;
  icon: string;
  is_active: boolean;
  sort_order: number;
}

/** One Bulgarian message per invalid field. */
export type FeatureDraftErrors = Partial<Record<keyof FeatureDraft, string>>;

export const FEATURE_NAME_MAX_LENGTH = 100;
export const FEATURE_SORT_ORDER_MIN = 0;

export const FEATURE_MESSAGES = {
  nameRequired: "Българското име е задължително",
  nameTooLong: `Българското име не може да бъде повече от ${FEATURE_NAME_MAX_LENGTH} символа`,
  categoryInvalid: "Невалидна категория",
  sortOrderNegative: "Сортиращият ред не може да бъде отрицателен",
} as const;

export const EMPTY_FEATURE_DRAFT: Readonly<FeatureDraft> = {
  name_bg: "",
  name_en: "",
  category: "interior",
  icon: "",
  is_active: true,
  sort_order: 0,
};

export function featureToDraft(feature: Feature): FeatureDraft {
  return {
    name_bg: feature.name_bg,
    name_en: feature.name_en || "",
    category: feature.category,
    icon: feature.icon || "",
    is_active: feature.is_active,
    sort_order: feature.sort_order,
  };
}

/** The form's rules. An empty result means the draft is valid. */
export function validateFeatureDraft(draft: FeatureDraft): FeatureDraftErrors {
  const errors: FeatureDraftErrors = {};

  if (!draft.name_bg.trim()) {
    errors.name_bg = FEATURE_MESSAGES.nameRequired;
  } else if (draft.name_bg.length > FEATURE_NAME_MAX_LENGTH) {
    errors.name_bg = FEATURE_MESSAGES.nameTooLong;
  }

  if (draft.sort_order < FEATURE_SORT_ORDER_MIN) {
    errors.sort_order = FEATURE_MESSAGES.sortOrderNegative;
  }

  return errors;
}
