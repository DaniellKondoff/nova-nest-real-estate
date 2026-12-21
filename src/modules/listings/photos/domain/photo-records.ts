import { isNewPhotoPrimary } from "./gallery-draft";
import type { PhotoRecord, PropertyPhoto } from "./photo";

interface NewPhotos {
  /** Stored photos that stay. None for a new property. */
  kept: readonly PropertyPhoto[];
  /** Addresses of the uploaded files, in the order they were picked. */
  urls: readonly string[];
  /** The property's Bulgarian title, used as the photos' description. */
  title: string;
}

/** The rows for newly uploaded photos. They come after every kept photo. */
export function planPhotoRecords({ kept, urls, title }: NewPhotos): PhotoRecord[] {
  const firstPosition = Math.max(-1, ...kept.map((photo) => photo.sort_order)) + 1;
  return urls.map((url, index) => ({
    url,
    alt_text_bg: title,
    is_primary: isNewPhotoPrimary(kept.length, index),
    sort_order: firstPosition + index,
  }));
}
