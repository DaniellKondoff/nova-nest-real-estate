/** Public API of the Features context for route handlers. Browser code imports from index.ts. */
import "server-only";

export { makeFeatureService, parseFeatureId } from "./adapters/next/make-feature-service";
export { errorResponse } from "@/modules/catalogue/shared/adapters/next";
