import Image from "next/image";
import { isNewPhotoPrimary, type GalleryDraft } from "@/modules/listings/photos/domain";
import { PhotoTile } from "./PhotoTile";

interface NewPhotosProps {
  gallery: GalleryDraft<File>;
  onRemove: (index: number) => void;
}

/** Previews of the picked files. */
export function NewPhotos({ gallery, onRemove }: NewPhotosProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
      {gallery.added.map((file, index) => {
        const previewUrl = URL.createObjectURL(file);
        return (
          <PhotoTile
            key={`${file.name}-${index}`}
            picture={
              <Image
                src={previewUrl}
                alt={`Preview ${index + 1}`}
                fill
                className="object-cover"
                sizes="120px"
                onLoad={() => URL.revokeObjectURL(previewUrl)}
              />
            }
            isPrimary={isNewPhotoPrimary(gallery.kept.length, index)}
            removeLabel={`Изтрий ${file.name}`}
            onRemove={() => onRemove(index)}
          >
            <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-xs p-2 truncate">{file.name}</div>
          </PhotoTile>
        );
      })}
    </div>
  );
}
