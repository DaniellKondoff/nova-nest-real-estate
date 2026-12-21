import { storePropertyImage } from "@/lib/storage";
import type { PhotoStorage } from "@/modules/listings/photos/application";
import { ListingError } from "@/modules/listings/shared/domain";

/** The picker has checked the files and made them smaller. */
export const supabasePhotoStorage: PhotoStorage = {
  async upload(propertyId, file) {
    try {
      return (await storePropertyImage(propertyId, file)).url;
    } catch (cause) {
      throw new ListingError("storage", (cause as Error).message, { cause });
    }
  },
};
