import type { SupabaseClient } from "@supabase/supabase-js";
import { createRemovalUseCases } from "@/modules/listings/inventory/application/removal-use-cases";
import { createSupabasePhotoRepository, storagePhotoFiles } from "@/modules/listings/photos/server";
import { createSupabasePropertyRepository } from "@/modules/listings/property/server";
import { nextPublicPages } from "@/modules/listings/shared/adapters/next";
import type { Database } from "@/types/database.generated";

/** The removal of listings on the real database and Storage. Check that the user is an admin before calling it. */
export function makeInventoryService(supabase: SupabaseClient<Database>) {
  const photos = createSupabasePhotoRepository(supabase);
  return createRemovalUseCases({
    records: createSupabasePropertyRepository(supabase),
    files: {
      urlsOf: async (listingId) => (await photos.listOf(listingId)).map(({ url }) => url),
      remove: storagePhotoFiles.remove,
    },
    pages: nextPublicPages,
  });
}
