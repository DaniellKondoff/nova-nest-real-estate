import { uploadPropertyImage } from "@/lib/storage";
import type { PhotoStorage } from "@/modules/listings/photos/application";
import { ListingError } from "@/modules/listings/shared/domain";

export const supabasePhotoStorage: PhotoStorage = {
  async upload(propertyId, file) {
    try {
      return (await uploadPropertyImage(propertyId, file)).url;
    } catch (cause) {
      throw new ListingError("storage", (cause as Error).message, { cause });
    }
  },
};
