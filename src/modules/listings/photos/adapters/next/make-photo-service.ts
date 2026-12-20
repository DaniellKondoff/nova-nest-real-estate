import type { SupabaseClient } from "@supabase/supabase-js";
import { deletePropertyImagesByUrls } from "@/lib/storage";
import { createSupabasePhotoRepository } from "@/modules/listings/photos/adapters/supabase/supabase-photo-repository";
import { createPhotoUseCases } from "@/modules/listings/photos/application/photo-use-cases";
import { nextPublicPages } from "@/modules/listings/shared/adapters/next";
import type { Database } from "@/types/database.generated";
import { parseNewPhotos, parsePhotoIds } from "./photo-bodies";

/** The photo use cases on the real database. Check that the user is an admin before calling any of them. */
export const makePhotoService = (supabase: SupabaseClient<Database>) =>
  createPhotoUseCases({
    photos: createSupabasePhotoRepository(supabase),
    files: { remove: (urls) => deletePropertyImagesByUrls([...urls]) },
    pages: nextPublicPages,
    parseNewPhotos,
    parsePhotoIds,
  });
