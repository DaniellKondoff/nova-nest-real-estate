import type { PhotoRecord, PropertyPhoto } from "@/modules/listings/photos/domain";

/** The photo rows in the database. Rejects with an "unavailable" ListingError when a write fails. */
export interface PhotoRepository {
  propertyExists(propertyId: number): Promise<boolean>;
  insert(propertyId: number, photos: readonly PhotoRecord[]): Promise<PropertyPhoto[]>;
  /** Deletes the rows with these ids, of whichever property. */
  delete(photoIds: readonly number[]): Promise<void>;
}
