/** Where the photo files live. */
export interface PhotoStorage {
  /** Stores a file and answers its public address. Rejects with a "storage" ListingError. */
  upload(propertyId: number, file: File): Promise<string>;
}
