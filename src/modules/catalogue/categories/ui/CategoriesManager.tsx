"use client";

import {
  CatalogueTable,
  DeleteTermDialog,
  LoadingState,
  ManagerHeader,
  RowActions,
} from "@/modules/catalogue/shared/ui";
import { categoryColumns } from "./category-columns";
import { CategoryForm } from "./CategoryForm";
import { useCategoriesManager } from "./useCategoriesManager";

/** The "Категории" tab of the admin settings. */
export function CategoriesManager() {
  const manager = useCategoriesManager();
  const { form } = manager;

  if (manager.loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <ManagerHeader
        title="Категории имоти"
        description="Управление на категории за имоти"
        addLabel="Добави категория"
        onAdd={manager.openCreateForm}
      />

      {form.mode !== "closed" && (
        <CategoryForm
          isEditing={form.mode === "edit"}
          isSaving={manager.saving}
          storedSlug={manager.editedTerm?.slug}
          draft={manager.draft}
          errors={manager.errors}
          onChange={manager.changeField}
          onSubmit={manager.submit}
          onCancel={manager.closeForm}
        />
      )}

      <CatalogueTable
        columns={categoryColumns(manager.toggleActive)}
        items={manager.items}
        emptyMessage="Няма създадени категории"
        actions={(category) => (
          <RowActions
            name={category.name_bg}
            onEdit={() => manager.openEditForm(category)}
            onDelete={() => manager.requestDelete(category)}
          />
        )}
      />

      <DeleteTermDialog
        name={manager.deleteTarget?.name_bg}
        title="Изтриване на категория"
        kind="категорията"
        isDeleting={manager.deleting}
        onCancel={manager.cancelDelete}
        onConfirm={manager.confirmDelete}
      />
    </div>
  );
}
