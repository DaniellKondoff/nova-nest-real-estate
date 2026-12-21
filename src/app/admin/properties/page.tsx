"use client";

import { useCallback, useEffect, useReducer, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import PropertiesTable from "@/components/admin/PropertiesTable";
import PropertiesSearchBar from "@/components/admin/PropertiesSearchBar";
import AdminPagination from "@/components/admin/AdminPagination";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import { useAdminToast } from "@/components/admin/AdminToast";
import {
  INITIAL_STATE,
  INVENTORY_MESSAGES,
  NOTHING_SELECTED,
  PAGE_SIZE,
  categoryOptions,
  inventoryReducer,
  listingReader,
  listingRemover,
  pageCount,
  type CategoryOption,
} from "@/modules/listings/inventory";

export default function PropertiesListPage() {
  const router = useRouter();
  const toast = useAdminToast();
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [state, dispatch] = useReducer(inventoryReducer, INITIAL_STATE);
  const { query, selection, pendingDelete, banner } = state;

  useEffect(() => {
    categoryOptions.list().then(setCategories, (error) => console.error("Error fetching categories:", error));
  }, []);

  useEffect(() => {
    dispatch({ type: "loadStarted" });
    listingReader.find(query).then(
      (page) => dispatch({ type: "loaded", page }),
      (error) => {
        console.error("Error fetching properties:", error);
        dispatch({ type: "loadFailed", message: error.message });
      }
    );
  }, [query]);

  // The green box stays for 5 seconds
  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => dispatch({ type: "bannerExpired" }), 5000);
    return () => clearTimeout(timer);
  }, [banner]);

  const changeSearch = useCallback((search: string) => dispatch({ type: "queryChanged", change: { search } }), []);

  const confirmDelete = async () => {
    const { id } = pendingDelete!;
    dispatch({ type: "deleteStarted" });
    try {
      await listingRemover.remove(id);
      dispatch({ type: "deleted", id });
    } catch (error) {
      console.error("Error deleting property:", error);
      dispatch({ type: "deleteFailed" });
      toast.error((error as Error).message);
    }
  };

  const confirmBulkDelete = async () => {
    dispatch({ type: "bulkStarted" });
    try {
      const { message } = await listingRemover.removeMany(selection);
      // When the list can't be loaded again, the old one stays.
      const page = await listingReader.find(query).catch(() => undefined);
      dispatch({ type: "bulkDeleted", message, page });
    } catch (error) {
      console.error("Error bulk deleting properties:", error);
      dispatch({ type: "bulkFailed" });
      toast.error((error as Error).message);
    }
  };

  if (state.loadError) {
    return (
      <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-800">{state.loadError}</p>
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
        onSearch={changeSearch}
        onCategoryFilter={(categoryId) => dispatch({ type: "queryChanged", change: { categoryId } })}
        onStatusFilter={(status) => dispatch({ type: "queryChanged", change: { status } })}
        categories={categories}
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
              onClick={() => dispatch({ type: "bulkAsked" })}
              className="inline-flex items-center px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded-md hover:bg-red-700 transition-colors"
            >
              Изтрий избраните
            </button>
          </div>
          <button
            onClick={() => dispatch({ type: "selectionChanged", selection: NOTHING_SELECTED })}
            className="inline-flex items-center px-3 py-1.5 bg-gray-500 text-white text-sm font-medium rounded-md hover:bg-gray-600 transition-colors"
          >
            Отмени избора
          </button>
        </div>
      )}

      {/* Loading State */}
      {state.loading ? (
        <div role="status" className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
          <span className="ml-3 text-gray-600">Зареждане...</span>
        </div>
      ) : (
        <>
          <PropertiesTable
            listings={state.items}
            selection={selection}
            onSelect={(selection) => dispatch({ type: "selectionChanged", selection })}
            onEdit={(id) => router.push(`/admin/properties/${id}/edit`)}
            onDelete={(id) => dispatch({ type: "deleteAsked", id })}
            onAdd={() => router.push("/admin/properties/new/edit")}
          />

          <AdminPagination
            currentPage={query.page}
            totalPages={pageCount(state.total)}
            totalResults={state.total}
            onPageChange={(page) => dispatch({ type: "queryChanged", change: { page } })}
            itemsPerPage={PAGE_SIZE}
          />
        </>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={pendingDelete !== null}
        propertyTitle={pendingDelete?.title ?? ""}
        onConfirm={confirmDelete}
        onCancel={() => dispatch({ type: "deleteCancelled" })}
        loading={state.deleting}
      />

      {/* Bulk Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={state.bulkConfirmOpen}
        propertyTitle={INVENTORY_MESSAGES.howMany(selection.length)}
        onConfirm={confirmBulkDelete}
        onCancel={() => dispatch({ type: "bulkCancelled" })}
        loading={state.bulkDeleting}
        isBulk={true}
      />
    </div>
  );
}
