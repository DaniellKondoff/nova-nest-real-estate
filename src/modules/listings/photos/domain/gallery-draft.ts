import type { PhotoFile, PropertyPhoto } from "./photo";
import { nextPrimaryPhoto } from "./primary-photo";

/** The photos of a property while the admin edits them. Nothing is stored before the property is saved. */
export interface GalleryDraft<PickedFile extends PhotoFile = PhotoFile> {
  /** Stored photos that stay. */
  kept: readonly PropertyPhoto[];
  /** Ids of stored photos to remove on save. */
  removedIds: readonly number[];
  /** New files, in the order they were picked. */
  added: readonly PickedFile[];
}

export const openGallery = <PickedFile extends PhotoFile>(
  stored: readonly PropertyPhoto[] = []
): GalleryDraft<PickedFile> => ({ kept: stored, removedIds: [], added: [] });

/** When the main photo goes, the draft shows which one the server will make the main photo. */
export function removeStoredPhoto<PickedFile extends PhotoFile>(
  gallery: GalleryDraft<PickedFile>,
  id: number
): GalleryDraft<PickedFile> {
  const kept = gallery.kept.filter((photo) => photo.id !== id);
  const promoted = nextPrimaryPhoto(kept);
  return {
    ...gallery,
    kept: promoted ? kept.map((photo) => (photo === promoted ? { ...photo, is_primary: true } : photo)) : kept,
    removedIds: [...gallery.removedIds, id],
  };
}

export const addPhotoFiles = <PickedFile extends PhotoFile>(
  gallery: GalleryDraft<PickedFile>,
  files: readonly PickedFile[]
): GalleryDraft<PickedFile> => ({ ...gallery, added: [...gallery.added, ...files] });

export const removeNewPhoto = <PickedFile extends PhotoFile>(
  gallery: GalleryDraft<PickedFile>,
  index: number
): GalleryDraft<PickedFile> => ({ ...gallery, added: gallery.added.filter((_, position) => position !== index) });

/** How many photos the property will have after a save. */
export const photoCount = (gallery: GalleryDraft): number => gallery.kept.length + gallery.added.length;

/** The first new photo becomes the main one only when no stored photo is kept. */
export const isNewPhotoPrimary = (keptCount: number, index: number): boolean => keptCount === 0 && index === 0;
