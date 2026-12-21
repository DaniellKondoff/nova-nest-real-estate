import { INVENTORY_MESSAGES } from "@/modules/listings/inventory/domain";

interface EmptyListProps {
  /** Whether a search or a filter may be why nothing is listed. */
  isFiltered: boolean;
  onAdd: () => void;
  onClearFilters: () => void;
}

export function EmptyList({ isFiltered, onAdd, onClearFilters }: EmptyListProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
      <p className="text-gray-500 text-lg mb-4">
        {isFiltered ? INVENTORY_MESSAGES.noMatches : INVENTORY_MESSAGES.noListings}
      </p>
      <button
        onClick={isFiltered ? onClearFilters : onAdd}
        className="inline-flex items-center px-4 py-2 bg-[#D4AF37] text-white font-medium rounded-lg hover:bg-[#B8941F] transition-colors"
      >
        {isFiltered ? "Изчисти филтрите" : "Добави имот"}
      </button>
    </div>
  );
}
