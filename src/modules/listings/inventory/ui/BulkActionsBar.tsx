import { INVENTORY_MESSAGES, type Selection } from "@/modules/listings/inventory/domain";

interface BulkActionsBarProps {
  selection: Selection;
  onDelete: () => void;
  onClear: () => void;
}

/** What can be done with the selected listings; nothing when none is. */
export function BulkActionsBar({ selection, onDelete, onClear }: BulkActionsBarProps) {
  if (selection.length === 0) return null;
  return (
    <div className="bg-blue-100 border border-blue-200 rounded-lg p-4 mb-4 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-blue-900">{INVENTORY_MESSAGES.selected(selection.length)}</span>
        <button
          onClick={onDelete}
          className="inline-flex items-center px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded-md hover:bg-red-700 transition-colors"
        >
          Изтрий избраните
        </button>
      </div>
      <button
        onClick={onClear}
        className="inline-flex items-center px-3 py-1.5 bg-gray-500 text-white text-sm font-medium rounded-md hover:bg-gray-600 transition-colors"
      >
        Отмени избора
      </button>
    </div>
  );
}
