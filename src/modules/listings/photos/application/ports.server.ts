import type { PhotoRecord, PropertyPhoto } from "@/modules/listings/photos/domain";

/** The photo rows in the database. Rejects with an "unavailable" ListingError when a query fails. */
export interface PhotoRepository {
  propertyExists(propertyId: number): Promise<boolean>;
  listOf(propertyId: number): Promise<PropertyPhoto[]>;
  insert(propertyId: number, photos: readonly PhotoRecord[]): Promise<PropertyPhoto[]>;
  /** Deletes those of the ids that belong to the property, and answers the addresses of their files. */
  delete(propertyId: number, photoIds: readonly number[]): Promise<string[]>;
  /** The database takes the mark off the property's other photos. */
  makePrimary(photoId: number): Promise<void>;
}

/** The photo files, for the server. */
export interface PhotoFiles {
  remove(urls: readonly string[]): Promise<void>;
}
