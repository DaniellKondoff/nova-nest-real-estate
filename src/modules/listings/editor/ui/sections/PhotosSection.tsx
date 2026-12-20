import { PhotosField, type GalleryDraftState } from "@/modules/listings/photos";
import { FormSection } from "../fields";

/** `error` is about the photos as a whole; the picker shows its own messages. */
export function PhotosSection({ photos, error }: { photos: GalleryDraftState; error: string | null }) {
  return (
    <FormSection title="Снимки" required>
      <PhotosField photos={photos} />
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}
    </FormSection>
  );
}
