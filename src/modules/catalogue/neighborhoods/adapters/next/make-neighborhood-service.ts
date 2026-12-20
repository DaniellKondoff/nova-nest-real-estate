import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createSupabaseNeighborhoodRepository,
  createSupabaseNeighborhoodUsage,
} from "@/modules/catalogue/neighborhoods/adapters/supabase";
import { NEIGHBORHOOD_MESSAGES } from "@/modules/catalogue/neighborhoods/domain";
import { parseId, parseWith } from "@/modules/catalogue/shared/adapters/next";
import { createNextPublicCache } from "@/modules/catalogue/shared/adapters/next/next-public-cache";
import { createCrudUseCases } from "@/modules/catalogue/shared/application/crud-use-cases";
import type { Database } from "@/types/database.generated";
import { neighborhoodCreateSchema, neighborhoodUpdateSchema } from "./neighborhood-schemas";

/** The Neighborhoods use cases on the real database. Check that the user is an admin before calling any of them. */
export function makeNeighborhoodService(supabase: SupabaseClient<Database>) {
  const repository = createSupabaseNeighborhoodRepository(supabase);
  return createCrudUseCases({
    repository,
    usage: createSupabaseNeighborhoodUsage(supabase),
    cache: createNextPublicCache("neighborhoods"),
    parseCreate: parseWith(neighborhoodCreateSchema),
    parseUpdate: parseWith(neighborhoodUpdateSchema),
    messages: { notFound: NEIGHBORHOOD_MESSAGES.notFound, inUse: NEIGHBORHOOD_MESSAGES.inUse },
    uniqueSlug: {
      lookup: repository,
      slugOf: (neighborhood) => neighborhood.slug,
      takenMessage: NEIGHBORHOOD_MESSAGES.slugTaken,
    },
  });
}

export const parseNeighborhoodId = (id: string) => parseId(id, NEIGHBORHOOD_MESSAGES.idInvalid);
