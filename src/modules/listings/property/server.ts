/** Public API of the Property context for route handlers. Browser code imports from index.ts. */
import "server-only";

export { makePropertyService } from "./adapters/next/make-property-service";
export { createSupabasePropertyRepository } from "./adapters/supabase";
export { errorResponse, parsePropertyId } from "@/modules/listings/shared/adapters/next";
