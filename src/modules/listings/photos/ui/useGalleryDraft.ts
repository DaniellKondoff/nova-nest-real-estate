import { useState } from "react";
import { compressPhoto } from "@/modules/listings/photos/adapters/storage/compress";
import {
  addPhotoFiles,
  checkPhotoFiles,
  openGallery,
  photoCount,
  removeNewPhoto,
  removeStoredPhoto,
  type PropertyPhoto,
} from "@/modules/listings/photos/domain";

/** The photos of the form: what is kept, removed and new, and how picking files goes. */
export function useGalleryDraft(stored?: readonly PropertyPhoto[], compress: (file: File) => Promise<File> = compressPhoto) {
  const [gallery, setGallery] = useState(() => openGallery<File>(stored));
  const [isCompressing, setIsCompressing] = useState(false);
  /** Why the last picked files were refused. */
  const [pickProblem, setPickProblem] = useState<string | null>(null);

  async function pick(files: readonly File[]) {
    const problem = checkPhotoFiles(files, photoCount(gallery));
    setPickProblem(problem);
    if (problem) return;

    setIsCompressing(true);
    try {
      const compressed = await Promise.all(files.map(compress));
      // Added to the new photos of the moment they were picked: one removed in the meantime comes back.
      setGallery((current) => addPhotoFiles({ ...current, added: gallery.added }, compressed));
    } finally {
      setIsCompressing(false);
    }
  }

  return {
    gallery,
    isCompressing,
    pickProblem,
    pick,
    removeNew(index: number) {
      setGallery((current) => removeNewPhoto(current, index));
      setPickProblem(null);
    },
    removeStored(id: number) {
      setGallery((current) => removeStoredPhoto(current, id));
    },
  };
}

export type GalleryDraftState = ReturnType<typeof useGalleryDraft>;
