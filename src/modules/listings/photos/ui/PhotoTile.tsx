import type { ReactNode } from "react";
import { X } from "lucide-react";

interface PhotoTileProps {
  picture: ReactNode;
  isPrimary: boolean;
  /** Names the remove button for screen readers. */
  removeLabel: string;
  onRemove: () => void;
  children?: ReactNode;
}

/** One photo with its "Главна" badge and its remove button. */
export function PhotoTile({ picture, isPrimary, removeLabel, onRemove, children }: PhotoTileProps) {
  return (
    <div className="relative group rounded-lg overflow-hidden border-2 border-gray-200">
      <div className="relative w-full h-[120px] bg-gray-100">{picture}</div>

      {isPrimary && (
        <div className="absolute top-2 left-2 bg-[#D4AF37] text-white text-xs font-medium px-2 py-1 rounded">
          Главна
        </div>
      )}

      <button
        type="button"
        onClick={onRemove}
        className="absolute top-2 right-2 bg-red-600 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700"
        title="Изтрий"
        aria-label={removeLabel}
      >
        <X className="w-4 h-4" />
      </button>

      {children}
    </div>
  );
}
