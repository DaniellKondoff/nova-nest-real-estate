import type { PhotoRecord, PropertyPhoto } from "@/modules/listings/photos/domain";
import type { PublicPages } from "@/modules/listings/shared/application/ports.server";
import { ListingError } from "@/modules/listings/shared/domain";
import type { PhotoRepository } from "./ports.server";

interface PhotoUseCasesConfig {
  photos: PhotoRepository;
  pages: PublicPages;
  /** Check a request body and return its data, or throw a "validation" ListingError. */
  parseNewPhotos: (body: unknown) => PhotoRecord[];
  parsePhotoIds: (body: unknown) => number[];
}

/** What an admin can do with a property's photo rows. The files are in Storage, put there by the browser. */
export const createPhotoUseCases = ({ photos, pages, parseNewPhotos, parsePhotoIds }: PhotoUseCasesConfig) => ({
  async add(propertyId: number, body: unknown): Promise<PropertyPhoto[]> {
    const records = parseNewPhotos(body);
    if (!(await photos.propertyExists(propertyId))) throw new ListingError("not-found", "Имотът не е намерен");
    const stored = await photos.insert(propertyId, records);
    pages.revalidate();
    return stored;
  },

  async remove(body: unknown): Promise<void> {
    await photos.delete(parsePhotoIds(body));
    pages.revalidate();
  },
});
