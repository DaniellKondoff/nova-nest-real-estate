/** Why a catalogue operation failed, independent of HTTP or the database. */
export type CatalogueErrorKind = "validation" | "not-found" | "in-use" | "slug-taken" | "unavailable";

interface CatalogueErrorOptions extends ErrorOptions {
  /** What exactly was invalid, for whoever called the API. */
  details?: unknown;
}

/** A failed catalogue operation. The message is the Bulgarian text for the admin; the cause is for the log. */
export class CatalogueError extends Error {
  readonly kind: CatalogueErrorKind;
  readonly details?: unknown;

  constructor(kind: CatalogueErrorKind, message: string, options?: CatalogueErrorOptions) {
    super(message, options);
    this.name = "CatalogueError";
    this.kind = kind;
    this.details = options?.details;
  }
}
