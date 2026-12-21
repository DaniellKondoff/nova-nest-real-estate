import {
  INVENTORY_MESSAGES,
  isPartOfPage,
  isWholePage,
  selectPage,
  toggle,
  type ListingSummary,
  type Selection,
} from "@/modules/listings/inventory/domain";
import { CHECKBOX, ListingRow } from "./ListingRow";

const HEADING = "px-4 py-3 text-left font-semibold text-gray-700 text-sm";

interface ListingsTableProps {
  listings: readonly ListingSummary[];
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
  onAdd: () => void;
}

export function ListingsTable({ listings, selection, onSelect, onEdit, onDelete, onAdd }: ListingsTableProps) {
  if (listings.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
        <p className="text-gray-500 text-lg mb-4">{INVENTORY_MESSAGES.noListings}</p>
        <button
          onClick={onAdd}
          className="inline-flex items-center px-4 py-2 bg-[#D4AF37] text-white font-medium rounded-lg hover:bg-[#B8941F] transition-colors"
        >
          Добави имот
        </button>
      </div>
    );
  }

  const visibleIds = listings.map((listing) => listing.id);
  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-left w-12">
                <input
                  type="checkbox"
                  checked={isWholePage(selection, visibleIds)}
                  ref={(input) => {
                    if (input) input.indeterminate = isPartOfPage(selection, visibleIds);
                  }}
                  onChange={(e) => onSelect(selectPage(visibleIds, e.target.checked))}
                  aria-label="Избери всички на страницата"
                  className={CHECKBOX}
                />
              </th>
              <th className={`${HEADING} w-20`}>Снимка</th>
              <th className={`${HEADING} min-w-[200px]`}>Заглавие</th>
              <th className={`${HEADING} whitespace-nowrap`}>Цена</th>
              <th className={HEADING}>Категория</th>
              <th className={HEADING}>Квартал</th>
              <th className={HEADING}>Статус</th>
              <th className={HEADING}>Прегледи</th>
              <th className={`${HEADING} w-24`}>Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {listings.map((listing) => (
              <ListingRow
                key={listing.id}
                listing={listing}
                isSelected={selection.includes(listing.id)}
                onSelect={(checked) => onSelect(toggle(selection, listing.id, checked))}
                onEdit={() => onEdit(listing.id)}
                onDelete={() => onDelete(listing.id)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
