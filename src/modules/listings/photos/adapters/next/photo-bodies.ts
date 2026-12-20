import type { PhotoRecord } from "@/modules/listings/photos/domain";
import { ListingError } from "@/modules/listings/shared/domain";

/** The list under a key of a request body. Nothing else about the body is checked. */
function nonEmptyList(body: unknown, key: string, missing: string): unknown[] {
  const list = (body as Record<string, unknown>)[key];
  if (!Array.isArray(list) || list.length === 0) throw new ListingError("validation", missing);
  return list;
}

export const parseNewPhotos = (body: unknown): PhotoRecord[] =>
  (nonEmptyList(body, "images", "Моля предоставете снимки") as Partial<PhotoRecord>[]).map((image) => ({
    url: image.url as string,
    alt_text_bg: image.alt_text_bg || null,
    is_primary: image.is_primary || false,
    sort_order: image.sort_order || 0,
  }));

export const parsePhotoIds = (body: unknown): number[] =>
  nonEmptyList(body, "imageIds", "Моля предоставете ID на снимки за изтриване") as number[];
