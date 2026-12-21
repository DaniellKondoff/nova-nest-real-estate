"use client";

import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import PropertiesTable from "@/components/admin/PropertiesTable";
import PropertiesSearchBar from "@/components/admin/PropertiesSearchBar";
import AdminPagination from "@/components/admin/AdminPagination";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import {
  INVENTORY_MESSAGES,
  NOTHING_SELECTED,
  PAGE_SIZE,
  pageCount,
  useInventory,
} from "@/modules/listings/inventory";

export default function PropertiesListPage() {
  const router = useRouter();
  const inventory = useInventory();
  const { query, selection, pendingDelete, banner, loadError } = inventory;

  if (loadError) {
    return (
      <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-800">{loadError}</p>
      </div>
    );
  }

  return (
    <div>
      {/* Page Heading */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Імоти</h1>
        <p className="mt-2 text-gray-600">Управление на имоти и обяви</p>
      </div>

      <PropertiesSearchBar
        categories={inventory.categories}
        onChange={inventory.changeQuery}
        onAdd={() => router.push("/admin/properties/create")}
      />

      {/* Success Message */}
      {banner && (
        <div role="status" className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
          <p className="text-sm text-green-800">{banner.text}</p>
        </div>
      )}

      {/* Bulk Actions Bar */}
      {selection.length > 0 && (
        <div className="bg-blue-100 border border-blue-200 rounded-lg p-4 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-blue-900">{INVENTORY_MESSAGES.selected(selection.length)}</span>
            <button
              onClick={inventory.askToRemoveSelected}
              className="inline-flex items-center px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded-md hover:bg-red-700 transition-colors"
            >
              Изтрий избраните
            </button>
          </div>
          <button
            onClick={() => inventory.select(NOTHING_SELECTED)}
            className="inline-flex items-center px-3 py-1.5 bg-gray-500 text-white text-sm font-medium rounded-md hover:bg-gray-600 transition-colors"
          >
            Отмени избора
          </button>
        </div>
      )}

      {/* Loading State */}
      {inventory.loading ? (
        <div role="status" className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
          <span className="ml-3 text-gray-600">Зареждане...</span>
        </div>
      ) : (
        <>
          <PropertiesTable
            listings={inventory.items}
            selection={selection}
            onSelect={inventory.select}
            onEdit={(id) => router.push(`/admin/properties/${id}/edit`)}
            onDelete={inventory.askToRemove}
            onAdd={() => router.push("/admin/properties/new/edit")}
          />

          <AdminPagination
            currentPage={query.page}
            totalPages={pageCount(inventory.total)}
            totalResults={inventory.total}
            onPageChange={(page) => inventory.changeQuery({ page })}
            itemsPerPage={PAGE_SIZE}
          />
        </>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={pendingDelete !== null}
        propertyTitle={pendingDelete?.title ?? ""}
        onConfirm={inventory.confirmRemove}
        onCancel={inventory.cancelRemove}
        loading={inventory.deleting}
      />

      {/* Bulk Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={inventory.bulkConfirmOpen}
        propertyTitle={INVENTORY_MESSAGES.howMany(selection.length)}
        onConfirm={inventory.confirmRemoveSelected}
        onCancel={inventory.cancelRemoveSelected}
        loading={inventory.bulkDeleting}
        isBulk={true}
      />
    </div>
  );
}
