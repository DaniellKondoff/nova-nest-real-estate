import type { FeatureListQuery, FeatureListView } from "@/modules/catalogue/features/application";
import { FEATURE_CATEGORIES, FEATURE_CATEGORY_LABELS } from "@/modules/catalogue/features/domain";

interface FeaturesToolbarProps {
  query: FeatureListQuery;
  isDefaultQuery: boolean;
  list: FeatureListView;
  /** The number of features before filtering. */
  total: number;
  onChange: (change: Partial<FeatureListQuery>) => void;
  onReset: () => void;
}

const LABEL_CLASS = "text-sm font-medium text-gray-700 whitespace-nowrap";
const SELECT_CLASS =
  "px-3 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm";

export function FeaturesToolbar({ query, isDefaultQuery, list, total, onChange, onReset }: FeaturesToolbarProps) {
  const ascending = query.direction === "asc";

  return (
    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <div className="flex items-center gap-2">
            <label htmlFor="features-category-filter" className={LABEL_CLASS}>
              Филтър по категория:
            </label>
            <select
              id="features-category-filter"
              value={query.category}
              onChange={(e) => onChange({ category: e.target.value as FeatureListQuery["category"] })}
              className={SELECT_CLASS}
            >
              <option value="all">Всички категории ({total})</option>
              {FEATURE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {FEATURE_CATEGORY_LABELS[category]} ({list.countByCategory[category]})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="features-sort-by" className={LABEL_CLASS}>
              Сортиране по:
            </label>
            <select
              id="features-sort-by"
              value={query.sortBy}
              onChange={(e) => onChange({ sortBy: e.target.value as FeatureListQuery["sortBy"] })}
              className={SELECT_CLASS}
            >
              <option value="sort_order">Сортиращ ред</option>
              <option value="name_bg">Име (български)</option>
              <option value="category">Категория</option>
              <option value="created_at">Дата на създаване</option>
            </select>
            <button
              onClick={() => onChange({ direction: ascending ? "desc" : "asc" })}
              className="px-3 py-1.5 border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-medium"
              title={`Сортиране ${ascending ? "възходящо" : "низходящо"}`}
            >
              {ascending ? "↑" : "↓"}
            </button>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-4">
          <div className="text-sm text-gray-600">
            Показване на {list.items.length} от {total} характеристики
          </div>
          {!isDefaultQuery && (
            <button onClick={onReset} className="text-sm text-blue-600 hover:text-blue-800 font-medium">
              Изчисти филтри
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
