/**
 * How the admin screens reach the catalogue. Every method rejects with a CatalogueError when it fails.
 * The screens reload the list after a change, so changes return nothing.
 */
export interface CatalogueGateway<Term, CreateBody, UpdateBody> {
  list(): Promise<Term[]>;
  create(body: CreateBody): Promise<void>;
  /** Changes only the fields in the body. */
  update(id: number, body: UpdateBody): Promise<void>;
  remove(id: number): Promise<void>;
}
