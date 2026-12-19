/** Public API of the Features context. Code outside src/modules imports only from here. */
export * from "./adapters/http";
export * from "./application";
export * from "./domain";
export { hasErrors } from "@/modules/catalogue/shared/domain";
