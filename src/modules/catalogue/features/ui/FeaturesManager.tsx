"use client";

import {
  CatalogueTable,
  DeleteTermDialog,
  LoadingState,
  ManagerHeader,
  RowActions,
} from "@/modules/catalogue/shared/ui";
import { featureColumns } from "./feature-columns";
import { FeatureForm } from "./FeatureForm";
import { FeaturesToolbar } from "./FeaturesToolbar";
import { useFeaturesManager } from "./useFeaturesManager";

/** The "Характеристики" tab of the admin settings. */
export function FeaturesManager() {
  const manager = useFeaturesManager();
  const { items, list, form } = manager;

  if (manager.loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <ManagerHeader
        title="Характеристики на имоти"
        description="Управление на характеристики за имоти"
        addLabel="Добави характеристика"
        onAdd={manager.openCreateForm}
      />

      <FeaturesToolbar
        query={manager.query}
        isDefaultQuery={manager.isDefaultQuery}
        list={list}
        total={items.length}
        onChange={manager.changeQuery}
        onReset={manager.resetQuery}
      />

      {form.mode !== "closed" && (
        <FeatureForm
          isEditing={form.mode === "edit"}
          isSaving={manager.saving}
          draft={manager.draft}
          errors={manager.errors}
          onChange={manager.changeField}
          onSubmit={manager.submit}
          onCancel={manager.closeForm}
        />
      )}

      <CatalogueTable
        columns={featureColumns(manager.toggleActive)}
        items={list.items}
        emptyMessage={
          items.length === 0 ? "Няма създадени характеристики" : "Няма характеристики, отговарящи на филтъра"
        }
        actions={(feature) => (
          <RowActions
            name={feature.name_bg}
            onEdit={() => manager.openEditForm(feature)}
            onDelete={() => manager.requestDelete(feature)}
          />
        )}
      />

      <DeleteTermDialog
        name={manager.deleteTarget?.name_bg}
        title="Изтриване на характеристика"
        kind="характеристиката"
        isDeleting={manager.deleting}
        onCancel={manager.cancelDelete}
        onConfirm={manager.confirmDelete}
      />
    </div>
  );
}
