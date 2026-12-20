import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createSupabaseCategoryRepository,
  createSupabaseCategoryUsage,
} from "@/modules/catalogue/categories/adapters/supabase";
import { CATEGORY_MESSAGES } from "@/modules/catalogue/categories/domain";
import { parseId, parseWith } from "@/modules/catalogue/shared/adapters/next";
import { createNextPublicCache } from "@/modules/catalogue/shared/adapters/next/next-public-cache";
import { createCrudUseCases } from "@/modules/catalogue/shared/application/crud-use-cases";
import type { Database } from "@/types/database.generated";
import { categoryCreateSchema, categoryUpdateSchema } from "./category-schemas";

/** The Categories use cases on the real database. Check that the user is an admin before calling any of them. */
export function makeCategoryService(supabase: SupabaseClient<Database>) {
  const repository = createSupabaseCategoryRepository(supabase);
  return createCrudUseCases({
    repository,
    usage: createSupabaseCategoryUsage(supabase),
    cache: createNextPublicCache("categories"),
    parseCreate: parseWith(categoryCreateSchema),
    parseUpdate: parseWith(categoryUpdateSchema),
    messages: { notFound: CATEGORY_MESSAGES.notFound, inUse: CATEGORY_MESSAGES.inUse },
    uniqueSlug: {
      lookup: repository,
      slugOf: (category) => category.slug,
      takenMessage: CATEGORY_MESSAGES.slugTaken,
    },
  });
}

export const parseCategoryId = (id: string) => parseId(id, CATEGORY_MESSAGES.idInvalid);
