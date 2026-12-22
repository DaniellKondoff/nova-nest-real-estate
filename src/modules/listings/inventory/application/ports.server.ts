/** The listing rows, as far as a removal needs them. */
export interface ListingRecords {
  exists(id: number): Promise<boolean>;
  /** The database removes what belongs to the listing. An id that isn't there is no failure. */
  delete(id: number): Promise<void>;
}

/** The photo files of the listings. */
export interface ListingPhotoFiles {
  /** The addresses of a listing's photos. */
  urlsOf(listingId: number): Promise<string[]>;
  remove(urls: readonly string[]): Promise<void>;
}
