/** Public API of the Inventory context for route handlers. Browser code imports from index.ts. */
import "server-only";

export { makeInventoryService } from "./adapters/next/make-inventory-service";
export { bulkRemovalResponse, parseBulkIds } from "./adapters/next/removal-bodies";
export { INVENTORY_MESSAGES } from "./domain";
export { errorResponse, parsePropertyId } from "@/modules/listings/shared/adapters/next";
