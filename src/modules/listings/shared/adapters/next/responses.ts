import { NextResponse } from "next/server";
import { ListingError, type ListingErrorKind } from "@/modules/listings/shared/domain";

const STATUS: Record<ListingErrorKind, number> = {
  validation: 400,
  "not-found": 404,
  unavailable: 500,
  storage: 500,
};

/** Turns whatever a route handler caught into its JSON answer: { error, details? }. */
export function errorResponse(error: unknown): NextResponse {
  if (!(error instanceof ListingError)) {
    console.error("Unexpected listing error:", error);
    return NextResponse.json({ error: "Вътрешна грешка на сървъра" }, { status: 500 });
  }

  if (error.cause) console.error(error.message, error.cause);
  // JSON leaves out details that are undefined.
  return NextResponse.json({ error: error.message, details: error.details }, { status: STATUS[error.kind] });
}
