import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createSupabaseFeatureRepository,
  createSupabaseFeatureUsage,
} from "@/modules/catalogue/features/adapters/supabase";
import { FEATURE_MESSAGES } from "@/modules/catalogue/features/domain";
import { parseId, parseWith } from "@/modules/catalogue/shared/adapters/next";
import { createCrudUseCases } from "@/modules/catalogue/shared/application/crud-use-cases";
import type { Database } from "@/types/database.generated";
import { featureCreateSchema, featureUpdateSchema } from "./feature-schemas";
import { nextFeatureCache } from "./next-feature-cache";

/** The Features use cases on the real database. Check that the user is an admin before calling any of them. */
export const makeFeatureService = (supabase: SupabaseClient<Database>) =>
  createCrudUseCases({
    repository: createSupabaseFeatureRepository(supabase),
    usage: createSupabaseFeatureUsage(supabase),
    cache: nextFeatureCache,
    parseCreate: parseWith(featureCreateSchema),
    parseUpdate: parseWith(featureUpdateSchema),
    messages: { notFound: FEATURE_MESSAGES.notFound, inUse: FEATURE_MESSAGES.inUse },
  });

export const parseFeatureId = (id: string) => parseId(id, FEATURE_MESSAGES.idInvalid);
