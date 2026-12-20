/** Why a listing operation failed, independent of HTTP, the database or Storage. */
export type ListingErrorKind = "validation" | "not-found" | "unavailable" | "storage";

interface ListingErrorOptions extends ErrorOptions {
  /** What exactly was invalid, for whoever called the API. */
  details?: unknown;
}

/** A failed listing operation. The message is the Bulgarian text for the admin; the cause is for the log. */
export class ListingError extends Error {
  readonly kind: ListingErrorKind;
  readonly details?: unknown;

  constructor(kind: ListingErrorKind, message: string, options?: ListingErrorOptions) {
    super(message, options);
    this.name = "ListingError";
    this.kind = kind;
    this.details = options?.details;
  }
}
