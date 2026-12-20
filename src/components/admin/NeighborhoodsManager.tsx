"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Typography } from "@/components/ui/typography";
import DeleteConfirmModal from "./DeleteConfirmModal";
import { Plus, Edit2, Trash2, Eye, EyeOff } from "lucide-react";
import { useNeighborhoodsManager } from "@/modules/catalogue/neighborhoods";

export default function NeighborhoodsManager() {
  const { items: neighborhoods, loading, form, draft, errors, deleteTarget, changeField, ...manager } =
    useNeighborhoodsManager();
  const isEditing = form.mode === "edit";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    manager.submit();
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
            Квартали Стара Загора
          </Typography>
          <Typography variant="p" className="text-gray-600 mt-1">
            Управление на квартали в Стара Загора
          </Typography>
        </div>
        <Button
          onClick={manager.openCreateForm}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
        >
          <Plus className="h-4 w-4" />
          Добави квартал
        </Button>
      </div>

      {/* Form */}
      {form.mode !== "closed" && (
        <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <Typography variant="h3" className="text-lg font-medium text-gray-900 mb-6">
            {isEditing ? "Редактиране на квартал" : "Нов квартал"}
          </Typography>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="neighborhood-name-bg" className="block text-sm font-medium text-gray-700 mb-1">
                  Име (български) *
                </label>
                <Input
                  id="neighborhood-name-bg"
                  value={draft.name_bg}
                  onChange={(e) => changeField("name_bg", e.target.value)}
                  placeholder="Например: Център"
                  className={errors.name_bg ? "border-red-500" : ""}
                />
                {errors.name_bg && (
                  <p className="text-red-500 text-sm mt-1">{errors.name_bg}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="neighborhood-name-en" className="block text-sm font-medium text-gray-700 mb-1">
                  Име (английски) *
                </label>
                <Input
                  id="neighborhood-name-en"
                  value={draft.name_en}
                  onChange={(e) => changeField("name_en", e.target.value)}
                  placeholder="Например: Center"
                  className={errors.name_en ? "border-red-500" : ""}
                />
                {errors.name_en && (
                  <p className="text-red-500 text-sm mt-1">{errors.name_en}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="neighborhood-slug" className="block text-sm font-medium text-gray-700 mb-1">
                  Slug *
                </label>
                <Input
                  id="neighborhood-slug"
                  value={draft.slug}
                  onChange={(e) => changeField("slug", e.target.value)}
                  placeholder="centar"
                  className={errors.slug ? "border-red-500" : ""}
                />
                {errors.slug && (
                  <p className="text-red-500 text-sm mt-1">{errors.slug}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="neighborhood-description" className="block text-sm font-medium text-gray-700 mb-1">
                Описание
              </label>
              <textarea
                id="neighborhood-description"
                value={draft.description}
                onChange={(e) => changeField("description", e.target.value)}
                placeholder="Кратко описание на квартала..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="neighborhood-center-lat" className="block text-sm font-medium text-gray-700 mb-1">
                  Централна ширина (lat)
                </label>
                <Input
                  id="neighborhood-center-lat"
                  type="number"
                  step="any"
                  value={draft.center_lat}
                  onChange={(e) => changeField("center_lat", e.target.value)}
                  placeholder="42.4258"
                  className={errors.center_lat ? "border-red-500" : ""}
                />
                {errors.center_lat && (
                  <p className="text-red-500 text-sm mt-1">{errors.center_lat}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="neighborhood-center-lng" className="block text-sm font-medium text-gray-700 mb-1">
                  Централна дължина (lng)
                </label>
                <Input
                  id="neighborhood-center-lng"
                  type="number"
                  step="any"
                  value={draft.center_lng}
                  onChange={(e) => changeField("center_lng", e.target.value)}
                  placeholder="25.6345"
                  className={errors.center_lng ? "border-red-500" : ""}
                />
                {errors.center_lng && (
                  <p className="text-red-500 text-sm mt-1">{errors.center_lng}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="neighborhood-seo-title" className="block text-sm font-medium text-gray-700 mb-1">
                  SEO заглавие
                </label>
                <Input
                  id="neighborhood-seo-title"
                  value={draft.seo_title}
                  onChange={(e) => changeField("seo_title", e.target.value)}
                  placeholder="SEO заглавие"
                />
              </div>
              
              <div>
                <label htmlFor="neighborhood-seo-description" className="block text-sm font-medium text-gray-700 mb-1">
                  SEO описание
                </label>
                <Input
                  id="neighborhood-seo-description"
                  value={draft.seo_description}
                  onChange={(e) => changeField("seo_description", e.target.value)}
                  placeholder="SEO описание"
                />
              </div>
              
              <div>
                <label htmlFor="neighborhood-seo-keywords" className="block text-sm font-medium text-gray-700 mb-1">
                  SEO ключови думи
                </label>
                <Input
                  id="neighborhood-seo-keywords"
                  value={draft.seo_keywords}
                  onChange={(e) => changeField("seo_keywords", e.target.value)}
                  placeholder="ключови, думи, разделени, със, запетаи"
                />
              </div>
            </div>
            
            <div className="flex items-center gap-4 pt-6 border-t border-gray-200">
              <Button 
                type="submit" 
                className="min-w-[160px] font-semibold bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition-colors"
              >
                {isEditing ? "Запази промените" : "Създай квартал"}
              </Button>
              <Button 
                type="button" 
                onClick={manager.closeForm}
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
                  Име (български)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Име (английски)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Slug
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Координати
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {neighborhoods.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    Няма създадени квартали
                  </td>
                </tr>
              ) : (
                neighborhoods.map((neighborhood) => (
                  <tr key={neighborhood.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {neighborhood.name_bg}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {neighborhood.name_en || "—"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900 font-mono">
                        {neighborhood.slug}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {neighborhood.center_lat && neighborhood.center_lng ? (
                          <span className="font-mono">
                            {neighborhood.center_lat.toFixed(4)}, {neighborhood.center_lng.toFixed(4)}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => manager.openEditForm(neighborhood)}
                          className="text-blue-600 hover:text-blue-900"
                          title="Редактирай"
                          aria-label={`Редактирай ${neighborhood.name_bg}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => manager.requestDelete(neighborhood)}
                          className="text-red-600 hover:text-red-900"
                          title="Изтрий"
                          aria-label={`Изтрий ${neighborhood.name_bg}`}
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
        onCancel={manager.cancelDelete}
        onConfirm={manager.confirmDelete}
        title="Изтриване на квартал"
        message={`Сигурни ли сте, че искате да изтриете квартала "${deleteTarget?.name_bg}"? Това действие не може да бъде отменено.`}
      />
    </div>
  );
}
