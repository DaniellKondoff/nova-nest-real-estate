import { isNewPhotoPrimary } from "./gallery-draft";
import type { PhotoRecord } from "./photo";

interface NewPhotos {
  /** Stored photos that stay. 0 for a new property. */
  keptCount: number;
  /** Addresses of the uploaded files, in the order they were picked. */
  urls: readonly string[];
  /** The property's Bulgarian title, used as the photos' description. */
  title: string;
}

/**
 * The rows for newly uploaded photos. They are numbered on from the count of kept photos, so after a removal
 * a new photo can get the position of a kept one.
 */
export const planPhotoRecords = ({ keptCount, urls, title }: NewPhotos): PhotoRecord[] =>
  urls.map((url, index) => ({
    url,
    alt_text_bg: title,
    is_primary: isNewPhotoPrimary(keptCount, index),
    sort_order: keptCount + index,
  }));
