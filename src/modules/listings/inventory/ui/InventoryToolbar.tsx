import { Plus, Search } from "lucide-react";
import { useCallback } from "react";
import type { CategoryOption } from "@/modules/listings/inventory/application";
import { STATUS_FILTERS, type ListingQuery } from "@/modules/listings/inventory/domain";
import { useSearchTerm } from "./useSearchTerm";

const SELECT =
  "block w-full h-10 px-3 border border-gray-300 rounded-md focus:ring-[#D4AF37] focus:border-[#D4AF37] text-sm";

interface InventoryToolbarProps {
  query: ListingQuery;
  categories: readonly CategoryOption[];
  onChange: (change: Partial<ListingQuery>) => void;
  onAdd: () => void;
}

export function InventoryToolbar({ query, categories, onChange, onAdd }: InventoryToolbarProps) {
  const changeSearch = useCallback((search: string) => onChange({ search }), [onChange]);
  const [searchTerm, setSearchTerm] = useSearchTerm(query.search, changeSearch);

  return (
    <div className="bg-white p-4 rounded-lg border border-gray-200 mb-4">
      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center">
        <div className="flex-1 relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Търсене по заглавие или адрес..."
            aria-label="Търсене"
            className="block w-full h-10 pl-10 pr-3 border border-gray-300 rounded-md focus:ring-[#D4AF37] focus:border-[#D4AF37] text-sm"
          />
        </div>

        <div className="w-full md:w-48">
          <select
            value={query.categoryId ?? ""}
            onChange={(e) => onChange({ categoryId: e.target.value ? Number(e.target.value) : null })}
            aria-label="Категория"
            className={SELECT}
          >
            <option value="">Всички категории</option>
            {categories.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full md:w-48">
          <select
            value={query.status ?? ""}
            onChange={(e) => onChange({ status: (e.target.value || null) as ListingQuery["status"] })}
            aria-label="Статус"
            className={SELECT}
          >
            <option value="">Всички</option>
            {STATUS_FILTERS.map(({ status, label }) => (
              <option key={status} value={status}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onAdd}
          className="inline-flex items-center justify-center gap-2 px-4 h-10 bg-[#D4AF37] text-white font-medium rounded-md hover:bg-[#B8941F] transition-colors whitespace-nowrap md:ml-auto"
        >
          <Plus className="h-5 w-5" />
          <span>Добави имот</span>
        </button>
      </div>
    </div>
  );
}
