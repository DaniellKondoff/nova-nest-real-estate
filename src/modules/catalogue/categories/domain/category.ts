import { validateRequiredText, validateSlug, type FieldErrors } from "@/modules/catalogue/shared/domain";

/** A property category ("категория"), as the admin API returns it. */
export interface Category {
  id: number;
  name_bg: string;
  name_en?: string | null;
  slug: string;
  icon?: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

/** What the admin edits in the form. Empty optional texts are "". The sort order can't be edited. */
export interface CategoryDraft {
  name_bg: string;
  name_en: string;
  slug: string;
  icon: string;
  is_active: boolean;
}

export type CategoryDraftErrors = FieldErrors<CategoryDraft>;

/** What the API stores. An optional text that is missing or "" means there is none. */
export type CategoryData = Omit<CategoryDraft, "name_en" | "icon"> & Partial<Pick<CategoryDraft, "name_en" | "icon">>;

export const CATEGORY_NAME_MAX_LENGTH = 50;

export const CATEGORY_MESSAGES = {
  nameRequired: "Българското име е задължително",
  nameTooLong: `Българското име не може да бъде повече от ${CATEGORY_NAME_MAX_LENGTH} символа`,
  idInvalid: "Невалиден ID на категория",
  notFound: "Категорията не е намерена",
  slugTaken: "Категория с този slug вече съществува",
  inUse: "Не можете да изтриете категория, която има свързани имоти",
} as const;

export const EMPTY_CATEGORY_DRAFT: Readonly<CategoryDraft> = {
  name_bg: "",
  name_en: "",
  slug: "",
  icon: "",
  is_active: true,
};

export function categoryToDraft(category: Category): CategoryDraft {
  return {
    name_bg: category.name_bg,
    name_en: category.name_en || "",
    slug: category.slug,
    icon: category.icon || "",
    is_active: category.is_active,
  };
}

/** The form's rules. An empty result means the draft is valid. */
export function validateCategoryDraft(draft: CategoryDraft): CategoryDraftErrors {
  const errors: CategoryDraftErrors = {};

  const nameError = validateRequiredText(draft.name_bg, CATEGORY_NAME_MAX_LENGTH, {
    required: CATEGORY_MESSAGES.nameRequired,
    tooLong: CATEGORY_MESSAGES.nameTooLong,
  });
  if (nameError) errors.name_bg = nameError;

  const slugError = validateSlug(draft.slug);
  if (slugError) errors.slug = slugError;

  return errors;
}

/**
 * The slug the form fills in while the admin types the Bulgarian name.
 * Known quirks, kept during the refactoring: Cyrillic letters stay (and then fail validateSlug), hyphens are dropped,
 * and spaces around the name become hyphens.
 */
export function suggestCategorySlug(nameBg: string): string {
  return nameBg
    .toLowerCase()
    .replace(/[^a-z0-9а-я\s]/g, "")
    .replace(/\s+/g, "-")
    .replace(/--+/g, "-")
    .trim();
}
