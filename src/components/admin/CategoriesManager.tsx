"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Typography } from "@/components/ui/typography";
import DeleteConfirmModal from "./DeleteConfirmModal";
import { Plus, Edit2, Trash2, Eye, EyeOff } from "lucide-react";
import { useCategoriesManager } from "@/modules/catalogue/categories";

export default function CategoriesManager() {
  const { items: categories, loading, form, draft, errors, deleteTarget, changeField, ...manager } =
    useCategoriesManager();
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
            Категории имоти
          </Typography>
          <Typography variant="p" className="text-gray-600 mt-1">
            Управление на категории за имоти
          </Typography>
        </div>
        <Button
          onClick={manager.openCreateForm}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
        >
          <Plus className="h-4 w-4" />
          Добави категория
        </Button>
      </div>

      {/* Form */}
      {form.mode !== "closed" && (
        <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <Typography variant="h3" className="text-lg font-medium text-gray-900 mb-6">
            {isEditing ? "Редактиране на категория" : "Нова категория"}
          </Typography>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="category-name-bg" className="block text-sm font-medium text-gray-700 mb-1">
                  Име (български) *
                </label>
                <Input
                  id="category-name-bg"
                  value={draft.name_bg}
                  onChange={(e) => changeField("name_bg", e.target.value)}
                  placeholder="Например: Апартаменти"
                  className={errors.name_bg ? "border-red-500" : ""}
                />
                {errors.name_bg && (
                  <p className="text-red-500 text-sm mt-1">{errors.name_bg}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="category-name-en" className="block text-sm font-medium text-gray-700 mb-1">
                  Име (английски)
                </label>
                <Input
                  id="category-name-en"
                  value={draft.name_en}
                  onChange={(e) => changeField("name_en", e.target.value)}
                  placeholder="Например: Apartments"
                />
              </div>
              
              <div>
                <label htmlFor="category-slug" className="block text-sm font-medium text-gray-700 mb-1">
                  Slug *
                </label>
                <Input
                  id="category-slug"
                  value={draft.slug}
                  onChange={(e) => changeField("slug", e.target.value)}
                  placeholder="apartments"
                  className={errors.slug ? "border-red-500" : ""}
                />
                {errors.slug && (
                  <p className="text-red-500 text-sm mt-1">{errors.slug}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="category-icon" className="block text-sm font-medium text-gray-700 mb-1">
                  Икона (Lucide)
                </label>
                <Input
                  id="category-icon"
                  value={draft.icon}
                  onChange={(e) => changeField("icon", e.target.value)}
                  placeholder="Например: home"
                />
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="category-is-active"
                checked={draft.is_active}
                onChange={(e) => changeField("is_active", e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="category-is-active" className="text-sm font-medium text-gray-700">
                Активна категория
              </label>
            </div>
            
            <div className="flex items-center gap-4 pt-6 border-t border-gray-200">
              <Button 
                type="submit" 
                className="min-w-[160px] font-semibold bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition-colors"
              >
                {isEditing ? "Запази промените" : "Създай категория"}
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
                  Икона
                </th>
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
                  Статус
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                    Няма създадени категории
                  </td>
                </tr>
              ) : (
                categories.map((category) => (
                  <tr key={category.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      {category.icon ? (
                        <div className="flex items-center">
                          <span className="text-sm text-gray-600">{category.icon}</span>
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {category.name_bg}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {category.name_en || "—"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900 font-mono">
                        {category.slug}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => manager.toggleActive(category)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          category.is_active
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {category.is_active ? (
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
                          onClick={() => manager.openEditForm(category)}
                          className="text-blue-600 hover:text-blue-900"
                          aria-label={`Редактирай ${category.name_bg}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => manager.requestDelete(category)}
                          className="text-red-600 hover:text-red-900"
                          aria-label={`Изтрий ${category.name_bg}`}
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
        title="Изтриване на категория"
        message={`Сигурни ли сте, че искате да изтриете категорията "${deleteTarget?.name_bg}"? Това действие не може да бъде отменено.`}
      />
    </div>
  );
}
