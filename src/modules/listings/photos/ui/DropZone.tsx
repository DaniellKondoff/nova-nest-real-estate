import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Loader2, Upload } from "lucide-react";
import { MAX_PHOTOS, PHOTO_FILE_TYPES } from "@/modules/listings/photos/domain";

interface DropZoneProps {
  /** Photos are being made smaller: no new ones until that is done. */
  isBusy: boolean;
  onPick: (files: File[]) => void;
}

/** Where the admin drops photos, or clicks to choose them. */
export function DropZone({ isBusy, onPick }: DropZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) onPick(Array.from(event.target.files));
    // So the same file can be chosen again.
    event.target.value = "";
  };

  /** Without preventDefault the browser opens a dropped file instead. */
  const handleDrag = (dragging: boolean) => (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(dragging);
  };

  const handleDrop = (event: DragEvent) => {
    handleDrag(false)(event);
    if (!isBusy) onPick(Array.from(event.dataTransfer.files));
  };

  return (
    <div
      onClick={() => {
        if (!isBusy) fileInputRef.current?.click();
      }}
      onDragOver={handleDrag(true)}
      onDragLeave={handleDrag(false)}
      onDrop={handleDrop}
      className={`
            border-2 border-dashed rounded-lg p-8 text-center transition-all
            ${isBusy ? "opacity-50 cursor-not-allowed pointer-events-none" : "cursor-pointer"}
            ${
              isDragging
                ? "border-[#D4AF37] bg-[#D4AF37]/10"
                : "border-gray-300 hover:border-[#D4AF37]"
            }
          `}
    >
      {isBusy ? (
        <>
          <Loader2 className="w-12 h-12 mx-auto text-gray-400 mb-4 animate-spin" />
          <p className="text-gray-700 font-medium mb-1">Компресиране на снимки...</p>
        </>
      ) : (
        <>
          <Upload className="w-12 h-12 mx-auto text-gray-400 mb-4" />
          <p className="text-gray-700 font-medium mb-1">Плъзнете снимки тук или кликнете за избор</p>
        </>
      )}
      <p className="text-sm text-gray-500">Максимум {MAX_PHOTOS} снимки общо, до 5MB всяка</p>
      <input
        ref={fileInputRef}
        type="file"
        accept={PHOTO_FILE_TYPES.join(",")}
        multiple
        onChange={handleChange}
        disabled={isBusy}
        aria-label="Снимки"
        className="hidden"
      />
    </div>
  );
}
