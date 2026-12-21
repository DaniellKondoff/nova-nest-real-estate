import type { PropertyPhoto } from "./photo";

/** The photo to make the main one when none of these is: the first in display order. Null when one already is. */
export function nextPrimaryPhoto(photos: readonly PropertyPhoto[]): PropertyPhoto | null {
  if (photos.length === 0 || photos.some((photo) => photo.is_primary)) return null;
  return photos.reduce((first, photo) =>
    photo.sort_order < first.sort_order || (photo.sort_order === first.sort_order && photo.id < first.id) ? photo : first
  );
}
