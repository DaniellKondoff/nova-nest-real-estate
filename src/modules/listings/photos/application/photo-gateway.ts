import type { PhotoRecord } from "@/modules/listings/photos/domain";

/**
 * The photo rows of a property, as the browser reaches them. Both calls answer whether the server did it, so the
 * caller decides what a refusal means; they reject only when there is no answer at all.
 */
export interface PhotoGateway {
  add(propertyId: number, photos: readonly PhotoRecord[]): Promise<boolean>;
  remove(propertyId: number, photoIds: readonly number[]): Promise<boolean>;
}
