/** Public API of the Photos context for browser code. Route handlers import from server.ts. */
export type * from "./application";
export * from "./domain";
export { httpPhotoGateway as photoGateway } from "./adapters/http/http-photo-gateway";

export { supabasePhotoStorage as photoStorage } from "./adapters/storage/supabase-photo-storage";
export { PhotosField } from "./ui/PhotosField";
export { useGalleryDraft, type GalleryDraftState } from "./ui/useGalleryDraft";
