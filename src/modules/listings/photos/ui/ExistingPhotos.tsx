import type { PropertyPhoto } from "@/modules/listings/photos/domain";
import { PhotoTile } from "./PhotoTile";

interface ExistingPhotosProps {
  photos: readonly PropertyPhoto[];
  onRemove: (id: number) => void;
}

/** The stored photos that stay. */
export function ExistingPhotos({ photos, onRemove }: ExistingPhotosProps) {
  return (
    <div>
      <h3 className="text-sm font-medium text-gray-700 mb-3">Съществуващи снимки</h3>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {photos.map((photo, index) => (
          <PhotoTile
            key={photo.id}
            picture={
              <img src={photo.url} alt={photo.alt_text_bg || `Image ${index + 1}`} className="w-full h-full object-cover" />
            }
            isPrimary={photo.is_primary}
            removeLabel={`Изтрий снимка ${index + 1}`}
            onRemove={() => onRemove(photo.id)}
          />
        ))}
      </div>
    </div>
  );
}
