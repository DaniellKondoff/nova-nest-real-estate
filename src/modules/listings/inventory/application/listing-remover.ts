/** Deletes listings for good, photos included. A refusal rejects with the message for the admin. */
export interface ListingRemover {
  remove(id: number): Promise<void>;
  /** Succeeds when at least one could be deleted; the message says how many. */
  removeMany(ids: readonly number[]): Promise<{ message: string; isComplete: boolean }>;
}
