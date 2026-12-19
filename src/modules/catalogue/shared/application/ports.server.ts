/**
 * What the server side of a catalogue context needs from the outside. Adapters reject with an "unavailable"
 * CatalogueError when the database fails. Checking who the user is stays in the route handlers.
 */

export interface CatalogueRepository<Term, CreateData, UpdateData> {
  /** In the order the admin sees them. */
  list(): Promise<Term[]>;
  findById(id: number): Promise<Term | null>;
  insert(data: CreateData): Promise<Term>;
  /** Changes only the fields in the data. */
  update(id: number, data: UpdateData): Promise<Term>;
  delete(id: number): Promise<void>;
}

/** Whether any listing refers to a term. */
export interface ListingUsage {
  isUsed(id: number): Promise<boolean>;
}

/** The public pages that show catalogue terms. */
export interface PublicCache {
  invalidate(): void;
}
