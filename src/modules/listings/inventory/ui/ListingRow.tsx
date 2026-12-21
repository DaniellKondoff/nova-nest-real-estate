import { Eye, Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { NO_VALUE, formatPrice, formatViewCount, type ListingSummary } from "@/modules/listings/inventory/domain";
import { StatusBadge } from "./StatusBadge";

export const CHECKBOX = "w-4 h-4 text-[#D4AF37] border-gray-300 rounded focus:ring-[#D4AF37]";

const Cell = ({ children }: { children: ReactNode }) => <td className="px-4 py-3">{children}</td>;

interface ListingRowProps {
  listing: ListingSummary;
  isSelected: boolean;
  onSelect: (checked: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ListingRow({ listing, isSelected, onSelect, onEdit, onDelete }: ListingRowProps) {
  const { title } = listing;
  return (
    <tr className={`hover:bg-gray-50 transition-colors ${isSelected ? "bg-blue-50" : ""}`}>
      <Cell>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => onSelect(e.target.checked)}
          aria-label={`Избери ${title}`}
          className={CHECKBOX}
        />
      </Cell>
      <Cell>
        <div className="relative w-[60px] h-[60px] rounded overflow-hidden bg-gray-100">
          <Image src={listing.thumbnailUrl} alt={title} fill className="object-cover" sizes="60px" />
        </div>
      </Cell>
      <Cell>
        <div className="text-sm font-medium text-gray-900 truncate max-w-[300px]">{title}</div>
      </Cell>
      <Cell>
        <div className="text-sm text-gray-900 font-medium whitespace-nowrap">
          {formatPrice(listing.priceEur, listing.priceBgn)}
        </div>
      </Cell>
      <Cell>
        <div className="text-sm text-gray-700">{listing.categoryName || NO_VALUE}</div>
      </Cell>
      <Cell>
        <div className="text-sm text-gray-700">{listing.neighborhoodName || NO_VALUE}</div>
      </Cell>
      <Cell>
        <StatusBadge status={listing.status} />
      </Cell>
      <Cell>
        <div className="flex items-center gap-1 text-sm text-gray-600">
          <Eye className="w-4 h-4" />
          <span className="font-medium">{formatViewCount(listing.viewCount)}</span>
        </div>
      </Cell>
      <Cell>
        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="p-1.5 text-[#D4AF37] hover:bg-[#D4AF37] hover:bg-opacity-10 rounded transition-colors"
            title="Редактирай"
            aria-label={`Редактирай ${title}`}
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
            title="Изтрий"
            aria-label={`Изтрий ${title}`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </Cell>
    </tr>
  );
}
