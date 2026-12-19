/** Why a catalogue operation failed, independent of HTTP or the database. */
export type CatalogueErrorKind = "validation" | "not-found" | "in-use" | "slug-taken" | "unavailable";

/** A failed catalogue operation. The message is the Bulgarian text for the admin; the cause is for the log. */
export class CatalogueError extends Error {
  readonly kind: CatalogueErrorKind;

  constructor(kind: CatalogueErrorKind, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "CatalogueError";
    this.kind = kind;
  }
}
