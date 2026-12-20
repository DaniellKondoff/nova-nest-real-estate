/** Public API of the Neighborhoods context for route handlers. Browser code imports from index.ts. */
import "server-only";

export { makeNeighborhoodService, parseNeighborhoodId } from "./adapters/next/make-neighborhood-service";
export { errorResponse } from "@/modules/catalogue/shared/adapters/next";
