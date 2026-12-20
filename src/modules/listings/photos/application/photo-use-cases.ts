import { nextPrimaryPhoto, type PhotoRecord, type PropertyPhoto } from "@/modules/listings/photos/domain";
import type { PublicPages } from "@/modules/listings/shared/application/ports.server";
import { ListingError } from "@/modules/listings/shared/domain";
import type { PhotoFiles, PhotoRepository } from "./ports.server";

interface PhotoUseCasesConfig {
  photos: PhotoRepository;
  files: PhotoFiles;
  pages: PublicPages;
  /** Check a request body and return its data, or throw a "validation" ListingError. */
  parseNewPhotos: (body: unknown) => PhotoRecord[];
  parsePhotoIds: (body: unknown) => number[];
}

/** What an admin can do with a property's photo rows. The browser itself puts the files in Storage. */
export function createPhotoUseCases({ photos, files, pages, parseNewPhotos, parsePhotoIds }: PhotoUseCasesConfig) {
  /** A file left behind harms nobody, so a failure only goes to the log. */
  async function removeFiles(urls: readonly string[]) {
    try {
      await files.remove(urls);
    } catch (error) {
      console.error("Failed to remove photo files:", urls, error);
    }
  }

  return {
    async add(propertyId: number, body: unknown): Promise<PropertyPhoto[]> {
      const records = parseNewPhotos(body);
      if (!(await photos.propertyExists(propertyId))) throw new ListingError("not-found", "Имотът не е намерен");
      const stored = await photos.insert(propertyId, records);
      pages.revalidate();
      return stored;
    },

    /** Removes photos of the property, rows and files. When the main one goes, the next photo takes its place. */
    async remove(propertyId: number, body: unknown): Promise<void> {
      const urls = await photos.delete(propertyId, parsePhotoIds(body));
      const promoted = nextPrimaryPhoto(await photos.listOf(propertyId));
      if (promoted) await photos.makePrimary(promoted.id);
      await removeFiles(urls);
      pages.revalidate();
    },
  };
}
