import { photoCount, type GalleryDraft } from "./gallery-draft";
import type { PhotoFile } from "./photo";

/** Stored and new photos together. */
export const MAX_PHOTOS = 10;
export const PHOTO_FILE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"] as const;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export const PHOTO_MESSAGES = {
  required: "Моля, добавете поне една снимка",
  tooMany: `Максимум ${MAX_PHOTOS} снимки`,
  onlyMore: (count: number) => `Можете да добавите само още ${count} снимки`,
  wrongType: "Невалиден тип на файл (jpg, jpeg, png, webp).",
  tooBig: "Файлът е твърде голям (макс. 5MB).",
} as const;

function checkPhotoFile(file: PhotoFile): string | null {
  if (!(PHOTO_FILE_TYPES as readonly string[]).includes(file.type)) return PHOTO_MESSAGES.wrongType;
  if (file.size > MAX_PHOTO_BYTES) return PHOTO_MESSAGES.tooBig;
  return null;
}

/** Why these files can't be added to a gallery that has `total` photos, or null when they can. One bad file refuses them all. */
export function checkPhotoFiles(files: readonly PhotoFile[], total: number): string | null {
  const free = MAX_PHOTOS - total;
  if (free <= 0) return PHOTO_MESSAGES.tooMany;
  if (files.length > free) return PHOTO_MESSAGES.onlyMore(free);
  for (const file of files) {
    const problem = checkPhotoFile(file);
    if (problem) return problem;
  }
  return null;
}

/** Why a property with this gallery can't be saved, or null when it can. */
export const checkGallery = (gallery: GalleryDraft): string | null =>
  photoCount(gallery) === 0 ? PHOTO_MESSAGES.required : null;
