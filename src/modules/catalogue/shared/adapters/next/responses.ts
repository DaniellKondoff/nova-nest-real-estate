import { NextResponse } from "next/server";
import { CatalogueError, type CatalogueErrorKind } from "@/modules/catalogue/shared/domain";

const STATUS: Record<CatalogueErrorKind, number> = {
  validation: 400,
  "not-found": 404,
  "in-use": 400,
  "slug-taken": 400,
  unavailable: 500,
};

/** Turns whatever a route handler caught into its JSON answer: { error, details? }. */
export function errorResponse(error: unknown): NextResponse {
  if (!(error instanceof CatalogueError)) {
    console.error("Unexpected catalogue error:", error);
    return NextResponse.json({ error: "Вътрешна грешка на сървъра" }, { status: 500 });
  }

  if (error.kind === "unavailable") console.error(error.message, error.cause);
  // JSON leaves out details that are undefined.
  return NextResponse.json({ error: error.message, details: error.details }, { status: STATUS[error.kind] });
}
