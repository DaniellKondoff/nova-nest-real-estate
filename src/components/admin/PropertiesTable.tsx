"use client";

import Image from "next/image";
import { Pencil, Trash2, Eye } from "lucide-react";
import {
  INVENTORY_MESSAGES,
  NO_VALUE,
  STATUS_BADGES,
  formatPrice,
  formatViewCount,
  isPartOfPage,
  isWholePage,
  selectPage,
  toggle,
  type ListingSummary,
  type Selection,
  type StatusTone,
} from "@/modules/listings/inventory";

const TONES: Record<StatusTone, string> = {
  green: "bg-green-100 text-green-800",
  yellow: "bg-yellow-100 text-yellow-800",
  red: "bg-red-100 text-red-800",
  blue: "bg-blue-100 text-blue-800",
  gray: "bg-gray-100 text-gray-800",
};

function StatusBadge({ status }: Pick<ListingSummary, "status">) {
  const { label, tone } = STATUS_BADGES[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${TONES[tone]}`}>
      {label}
    </span>
  );
}

interface ListingRowProps {
  listing: ListingSummary;
  isSelected: boolean;
  onSelect: (checked: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

function ListingRow({ listing, isSelected, onSelect, onEdit, onDelete }: ListingRowProps) {
  return (
    <tr className={`hover:bg-gray-50 transition-colors ${isSelected ? "bg-blue-50" : ""}`}>
      <td className="px-4 py-3">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => onSelect(e.target.checked)}
          aria-label={`Избери ${listing.title}`}
          className="w-4 h-4 text-[#D4AF37] border-gray-300 rounded focus:ring-[#D4AF37]"
        />
      </td>
      <td className="px-4 py-3">
        <div className="relative w-[60px] h-[60px] rounded overflow-hidden bg-gray-100">
          <Image src={listing.thumbnailUrl} alt={listing.title} fill className="object-cover" sizes="60px" />
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm font-medium text-gray-900 truncate max-w-[300px]">{listing.title}</div>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm text-gray-900 font-medium whitespace-nowrap">
          {formatPrice(listing.priceEur, listing.priceBgn)}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm text-gray-700">{listing.categoryName || NO_VALUE}</div>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm text-gray-700">{listing.neighborhoodName || NO_VALUE}</div>
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={listing.status} />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1 text-sm text-gray-600">
          <Eye className="w-4 h-4" />
          <span className="font-medium">{formatViewCount(listing.viewCount)}</span>
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="p-1.5 text-[#D4AF37] hover:bg-[#D4AF37] hover:bg-opacity-10 rounded transition-colors"
            title="Редактирай"
            aria-label={`Редактирай ${listing.title}`}
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
            title="Изтрий"
            aria-label={`Изтрий ${listing.title}`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}

const HEADING = "px-4 py-3 text-left font-semibold text-gray-700 text-sm";

interface PropertiesTableProps {
  listings: readonly ListingSummary[];
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
  onAdd: () => void;
}

export default function PropertiesTable({ listings, selection, onSelect, onEdit, onDelete, onAdd }: PropertiesTableProps) {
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
                  className="w-4 h-4 text-[#D4AF37] border-gray-300 rounded focus:ring-[#D4AF37]"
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
