import { validateRequiredText, type FieldErrors } from "@/modules/catalogue/shared/domain";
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

export type FeatureDraftErrors = FieldErrors<FeatureDraft>;

/** What the API stores. An optional text that is missing or "" means there is none. */
export type FeatureData = Omit<FeatureDraft, "name_en" | "icon"> & Partial<Pick<FeatureDraft, "name_en" | "icon">>;

export const FEATURE_NAME_MAX_LENGTH = 100;
export const FEATURE_SORT_ORDER_MIN = 0;

export const FEATURE_MESSAGES = {
  nameRequired: "Българското име е задължително",
  nameTooLong: `Българското име не може да бъде повече от ${FEATURE_NAME_MAX_LENGTH} символа`,
  categoryInvalid: "Невалидна категория",
  sortOrderNegative: "Сортиращият ред не може да бъде отрицателен",
  idInvalid: "Невалиден ID на характеристика",
  notFound: "Характеристиката не е намерена",
  inUse: "Не можете да изтриете характеристика, която се използва в имоти",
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

  const nameError = validateRequiredText(draft.name_bg, FEATURE_NAME_MAX_LENGTH, {
    required: FEATURE_MESSAGES.nameRequired,
    tooLong: FEATURE_MESSAGES.nameTooLong,
  });
  if (nameError) errors.name_bg = nameError;

  if (draft.sort_order < FEATURE_SORT_ORDER_MIN) {
    errors.sort_order = FEATURE_MESSAGES.sortOrderNegative;
  }

  return errors;
}
