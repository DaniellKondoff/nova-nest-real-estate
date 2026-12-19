/** Public API of the Categories context for route handlers. Browser code imports from index.ts. */
import "server-only";

export { makeCategoryService, parseCategoryId } from "./adapters/next/make-category-service";
export { errorResponse } from "@/modules/catalogue/shared/adapters/next";
