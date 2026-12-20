import type { PhotoStorage } from "@/modules/listings/photos/application";
import { ListingError } from "@/modules/listings/shared/domain";

/** Photo files for tests: an address is made of the property id and the file name. */
export function createInMemoryPhotoStorage() {
  const files = new Set<string>();
  let failure: string | null = null;

  const storage: PhotoStorage = {
    async upload(propertyId, file) {
      if (failure !== null) {
        const message = failure;
        failure = null;
        throw new ListingError("storage", message);
      }
      const url = `memory://${propertyId}/${file.name}`;
      files.add(url);
      return url;
    },
  };
  return {
    storage,
    files: () => [...files],
    /** The next upload fails with this message. */
    failNext: (message: string) => void (failure = message),
  };
}
