"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Typography } from "@/components/ui/typography";
import DeleteConfirmModal from "./DeleteConfirmModal";
import { Plus, Edit2, Trash2, Eye, EyeOff } from "lucide-react";
import {
  FEATURE_CATEGORIES,
  FEATURE_CATEGORY_LABELS,
  useFeaturesManager,
  type FeatureCategory,
  type FeatureListQuery,
} from "@/modules/catalogue/features";

export default function FeaturesManager() {
  const {
    loading,
    items: features,
    list: { items: visibleFeatures, countByCategory },
    query,
    changeQuery,
    resetQuery,
    isDefaultQuery,
    form,
    draft,
    errors,
    openCreateForm,
    openEditForm,
    changeField,
    submit,
    closeForm,
    toggleActive,
    deleteTarget,
    requestDelete,
    cancelDelete,
    confirmDelete,
  } = useFeaturesManager();
  const isEditing = form.mode === "edit";

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <Typography variant="p" className="text-gray-500 mt-2">Зареждане...</Typography>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Typography variant="h2" className="text-xl font-semibold text-gray-900">
            Характеристики на имоти
          </Typography>
          <Typography variant="p" className="text-gray-600 mt-1">
            Управление на характеристики за имоти
          </Typography>
        </div>
        <Button
          onClick={openCreateForm}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
        >
          <Plus className="h-4 w-4" />
          Добави характеристика
        </Button>
      </div>

      {/* Filter and Sort Controls */}
      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor="features-category-filter" className="text-sm font-medium text-gray-700 whitespace-nowrap">
                Филтър по категория:
              </label>
              <select
                id="features-category-filter"
                value={query.category}
                onChange={(e) => changeQuery({ category: e.target.value as FeatureListQuery["category"] })}
                className="px-3 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="all">
                  Всички категории ({features.length})
                </option>
                {FEATURE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {FEATURE_CATEGORY_LABELS[category]} ({countByCategory[category]})
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Options */}
            <div className="flex items-center gap-2">
              <label htmlFor="features-sort-by" className="text-sm font-medium text-gray-700 whitespace-nowrap">
                Сортиране по:
              </label>
              <select
                id="features-sort-by"
                value={query.sortBy}
                onChange={(e) => changeQuery({ sortBy: e.target.value as FeatureListQuery["sortBy"] })}
                className="px-3 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="sort_order">Сортиращ ред</option>
                <option value="name_bg">Име (български)</option>
                <option value="category">Категория</option>
                <option value="created_at">Дата на създаване</option>
              </select>
              <button
                onClick={() => changeQuery({ direction: query.direction === "asc" ? "desc" : "asc" })}
                className="px-3 py-1.5 border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-medium"
                title={`Сортиране ${query.direction === "asc" ? "възходящо" : "низходящо"}`}
              >
                {query.direction === "asc" ? "↑" : "↓"}
              </button>
            </div>
          </div>

          {/* Results Count and Clear Filter */}
          <div className="ml-auto flex items-center gap-4">
            <div className="text-sm text-gray-600">
              Показване на {visibleFeatures.length} от {features.length} характеристики
            </div>
            {!isDefaultQuery && (
              <button
                onClick={resetQuery}
                className="text-sm text-blue-600 hover:text-blue-800 font-medium"
              >
                Изчисти филтри
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Form */}
      {form.mode !== "closed" && (
        <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <Typography variant="h3" className="text-lg font-medium text-gray-900 mb-6">
            {isEditing ? "Редактиране на характеристика" : "Нова характеристика"}
          </Typography>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="feature-name-bg" className="block text-sm font-medium text-gray-700 mb-1">
                  Име (български) *
                </label>
                <Input
                  id="feature-name-bg"
                  value={draft.name_bg}
                  onChange={(e) => changeField("name_bg", e.target.value)}
                  placeholder="Например: Паркинг"
                  className={errors.name_bg ? "border-red-500" : ""}
                />
                {errors.name_bg && (
                  <p className="text-red-500 text-sm mt-1">{errors.name_bg}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="feature-name-en" className="block text-sm font-medium text-gray-700 mb-1">
                  Име (английски)
                </label>
                <Input
                  id="feature-name-en"
                  value={draft.name_en}
                  onChange={(e) => changeField("name_en", e.target.value)}
                  placeholder="Например: Parking"
                />
              </div>
              
              <div>
                <label htmlFor="feature-category" className="block text-sm font-medium text-gray-700 mb-1">
                  Категория *
                </label>
                <select
                  id="feature-category"
                  value={draft.category}
                  onChange={(e) => changeField("category", e.target.value as FeatureCategory)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {FEATURE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {FEATURE_CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label htmlFor="feature-icon" className="block text-sm font-medium text-gray-700 mb-1">
                  Икона (Lucide)
                </label>
                <Input
                  id="feature-icon"
                  value={draft.icon}
                  onChange={(e) => changeField("icon", e.target.value)}
                  placeholder="Например: car"
                />
              </div>
              
              <div>
                <label htmlFor="feature-sort-order" className="block text-sm font-medium text-gray-700 mb-1">
                  Сортиращ ред
                </label>
                <Input
                  id="feature-sort-order"
                  type="number"
                  min="0"
                  value={draft.sort_order}
                  onChange={(e) => changeField("sort_order", parseInt(e.target.value) || 0)}
                  placeholder="0"
                  className={errors.sort_order ? "border-red-500" : ""}
                />
                {errors.sort_order && (
                  <p className="text-red-500 text-sm mt-1">{errors.sort_order}</p>
                )}
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="is_active"
                checked={draft.is_active}
                onChange={(e) => changeField("is_active", e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="is_active" className="text-sm font-medium text-gray-700">
                Активна характеристика
              </label>
            </div>
            
            <div className="flex items-center gap-4 pt-6 border-t border-gray-200">
              <Button 
                type="submit" 
                className="min-w-[160px] font-semibold bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition-colors"
              >
                {isEditing ? "Запази промените" : "Създай характеристика"}
              </Button>
              <Button 
                type="button" 
                onClick={closeForm}
                className="min-w-[100px] bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-md transition-colors"
              >
                Отказ
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Икона
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Име (български)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Име (английски)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Категория
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Сортиращ ред
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Статус
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {visibleFeatures.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                    {features.length === 0 
                      ? "Няма създадени характеристики" 
                      : "Няма характеристики, отговарящи на филтъра"
                    }
                  </td>
                </tr>
              ) : (
                visibleFeatures.map((feature) => (
                  <tr key={feature.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      {feature.icon ? (
                        <div className="flex items-center">
                          <span className="text-sm text-gray-600">{feature.icon}</span>
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {feature.name_bg}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {feature.name_en || "—"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {FEATURE_CATEGORY_LABELS[feature.category]}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {feature.sort_order}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => toggleActive(feature)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          feature.is_active
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {feature.is_active ? (
                          <>
                            <Eye className="h-3 w-3" />
                            Активна
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            Неактивна
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditForm(feature)}
                          aria-label={`Редактирай ${feature.name_bg}`}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => requestDelete(feature)}
                          aria-label={`Изтрий ${feature.name_bg}`}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={deleteTarget !== null}
        propertyTitle={deleteTarget?.name_bg || ""}
        onCancel={cancelDelete}
        onConfirm={confirmDelete}
        title="Изтриване на характеристика"
        message={`Сигурни ли сте, че искате да изтриете характеристиката "${deleteTarget?.name_bg}"? Това действие не може да бъде отменено.`}
      />
    </div>
  );
}
