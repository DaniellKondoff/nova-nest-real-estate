/**
 * Public API of the Inventory context for browser code. Route handlers import from server.ts.
 * The page is a server file, so everything with hooks stays behind InventoryScreen, which is "use client".
 */
export type * from "./application";
export type * from "./domain";
export { default } from "./ui/InventoryScreen";
