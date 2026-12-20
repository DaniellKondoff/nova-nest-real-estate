/** Public API of the Photos context for browser code. Route handlers import from server.ts. */
export type * from "./application";
export * from "./domain";
export { httpPhotoGateway as photoGateway } from "./adapters/http/http-photo-gateway";
export { compressPhoto } from "./adapters/storage/compress";
export { supabasePhotoStorage as photoStorage } from "./adapters/storage/supabase-photo-storage";
