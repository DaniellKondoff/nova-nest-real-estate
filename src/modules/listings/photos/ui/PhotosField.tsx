import { MAX_PHOTOS, photoCount } from "@/modules/listings/photos/domain";
import { DropZone } from "./DropZone";
import { ExistingPhotos } from "./ExistingPhotos";
import { NewPhotos } from "./NewPhotos";
import type { GalleryDraftState } from "./useGalleryDraft";

/** The photo picker of the property form. Its state comes from useGalleryDraft(). */
export function PhotosField({ photos }: { photos: GalleryDraftState }) {
  const { gallery, isCompressing, pickProblem } = photos;
  const hasKept = gallery.kept.length > 0;
  const hasNew = gallery.added.length > 0;

  return (
    <div className="space-y-6">
      {hasKept && <ExistingPhotos photos={gallery.kept} onRemove={photos.removeStored} />}

      <div>
        {hasKept && <h3 className="text-sm font-medium text-gray-700 mb-3">Нови снимки</h3>}

        <DropZone isBusy={isCompressing} onPick={(files) => void photos.pick(files)} />

        {pickProblem && (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3 mt-3">
            <p className="text-sm text-red-800">{pickProblem}</p>
          </div>
        )}

        {hasNew && <NewPhotos gallery={gallery} onRemove={photos.removeNew} />}
      </div>

      {(hasKept || hasNew) && (
        <p className="text-sm text-gray-600">
          {photoCount(gallery)} от {MAX_PHOTOS} снимки общо.{" "}
          {!hasKept && " Първата нова снимка ще стане главната."}
        </p>
      )}
    </div>
  );
}
