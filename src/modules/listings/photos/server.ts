/** Public API of the Photos context for route handlers. Browser code imports from index.ts. */
import "server-only";

export { makePhotoService } from "./adapters/next/make-photo-service";
export { errorResponse, parsePropertyId } from "@/modules/listings/shared/adapters/next";
