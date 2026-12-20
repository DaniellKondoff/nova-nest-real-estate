/** Public API of the Property context for browser code. Route handlers import from server.ts. */
export type * from "./application";
export * from "./domain";
export { httpPropertyGateway as propertyGateway } from "./adapters/http/http-property-gateway";
export { createPropertySchema } from "./adapters/schema/property-schema";
