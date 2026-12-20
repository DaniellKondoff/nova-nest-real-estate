"use client";

import { categoryGateway } from "@/modules/catalogue/categories/adapters/http";
import {
  categoryToDraft,
  EMPTY_CATEGORY_DRAFT,
  validateCategoryDraft,
  type Category,
  type CategoryDraft,
} from "@/modules/catalogue/categories/domain";
import type { CatalogueGateway } from "@/modules/catalogue/shared/application";
import { followName } from "@/modules/catalogue/shared/domain";
import { useCatalogueManager } from "@/modules/catalogue/shared/ui";

/** The Categories screen: the shared catalogue state, with the slug filled in from the Bulgarian name. */
export function useCategoriesManager(
  gateway: CatalogueGateway<Category, CategoryDraft, Partial<CategoryDraft>> = categoryGateway
) {
  return useCatalogueManager<Category, CategoryDraft, CategoryDraft, Partial<CategoryDraft>>({
    gateway,
    emptyDraft: EMPTY_CATEGORY_DRAFT,
    toDraft: categoryToDraft,
    onFieldChange: (draft, field, previous) =>
      field === "name_bg" ? { ...draft, slug: followName(draft.slug, previous.name_bg, draft.name_bg) } : draft,
    validate: validateCategoryDraft,
    toCreateBody: (draft) => draft,
    toUpdateBody: (draft) => draft,
    toggleActive: (category) => ({ is_active: !category.is_active }),
    logLabel: "categories",
  });
}
