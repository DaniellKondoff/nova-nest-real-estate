import { deletePropertyImagesByUrls } from "@/lib/storage";
import type { PhotoFiles } from "@/modules/listings/photos/application/ports.server";

/** The files in Supabase Storage, with the service key: only for the server. */
export const storagePhotoFiles: PhotoFiles = {
  remove: (urls) => deletePropertyImagesByUrls([...urls]),
};
