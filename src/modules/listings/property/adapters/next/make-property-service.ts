import type { SupabaseClient } from "@supabase/supabase-js";
import { syncPropertyEmbedding } from "@/lib/embeddings/sync";
import {
  createSupabaseFeatureLinks,
  createSupabasePropertyRepository,
} from "@/modules/listings/property/adapters/supabase";
import { createPropertyUseCases } from "@/modules/listings/property/application/property-use-cases";
import { nextPublicPages } from "@/modules/listings/shared/adapters/next";
import type { Database } from "@/types/database.generated";
import { parsePropertyInput } from "./property-schemas";

/** The property use cases on the real database. Check that the user is an admin before calling any of them. */
export const makePropertyService = (supabase: SupabaseClient<Database>) =>
  createPropertyUseCases({
    properties: createSupabasePropertyRepository(supabase),
    features: createSupabaseFeatureLinks(supabase),
    searchIndex: { sync: syncPropertyEmbedding },
    pages: nextPublicPages,
    parse: parsePropertyInput,
  });
