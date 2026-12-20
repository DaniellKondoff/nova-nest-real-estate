"use client";

import {
  CatalogueTable,
  DeleteTermDialog,
  LoadingState,
  ManagerHeader,
  RowActions,
} from "@/modules/catalogue/shared/ui";
import { NEIGHBORHOOD_COLUMNS } from "./neighborhood-columns";
import { NeighborhoodForm } from "./NeighborhoodForm";
import { useNeighborhoodsManager } from "./useNeighborhoodsManager";

/** The "Квартали" tab of the admin settings. */
export function NeighborhoodsManager() {
  const manager = useNeighborhoodsManager();
  const { form } = manager;

  if (manager.loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <ManagerHeader
        title="Квартали Стара Загора"
        description="Управление на квартали в Стара Загора"
        addLabel="Добави квартал"
        onAdd={manager.openCreateForm}
      />

      {form.mode !== "closed" && (
        <NeighborhoodForm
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
        columns={NEIGHBORHOOD_COLUMNS}
        items={manager.items}
        emptyMessage="Няма създадени квартали"
        actions={(neighborhood) => (
          <RowActions
            name={neighborhood.name_bg}
            withTooltips
            onEdit={() => manager.openEditForm(neighborhood)}
            onDelete={() => manager.requestDelete(neighborhood)}
          />
        )}
      />

      <DeleteTermDialog
        name={manager.deleteTarget?.name_bg}
        title="Изтриване на квартал"
        kind="квартала"
        isDeleting={manager.deleting}
        onCancel={manager.cancelDelete}
        onConfirm={manager.confirmDelete}
      />
    </div>
  );
}
