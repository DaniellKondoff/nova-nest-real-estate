"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import PropertiesTable from "@/components/admin/PropertiesTable";
import PropertiesSearchBar from "@/components/admin/PropertiesSearchBar";
import AdminPagination from "@/components/admin/AdminPagination";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import { useAdminToast } from "@/components/admin/AdminToast";
import { getBrowserClient } from "@/lib/supabase/client";
import { getAllPropertyCategories } from "@/lib/queries/categories";
import {
  INVENTORY_MESSAGES,
  NOTHING_SELECTED,
  PAGE_SIZE,
  pageCount,
  rowRange,
  thumbnailOf,
  type ListingSummary,
  type Selection,
} from "@/modules/listings/inventory";
import type { PropertyCategory } from "@/types/property";

const LIST_COLUMNS = `
  *,
  category:property_categories(*),
  neighborhood:neighborhoods(*),
  images:property_images(id, url, is_primary, sort_order)
`;

const toSummary = (item: any): ListingSummary => ({
  id: item.id,
  title: item.title_bg,
  priceEur: item.price_eur,
  priceBgn: item.price_bgn,
  status: item.status,
  viewCount: item.view_count,
  categoryName: item.category?.name_bg ?? null,
  neighborhoodName: item.neighborhood?.name_bg ?? null,
  thumbnailUrl: thumbnailOf(item.images),
});

export default function PropertiesListPage() {
  const router = useRouter();
  const [listings, setListings] = useState<ListingSummary[]>([]);
  const [categories, setCategories] = useState<PropertyCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search and filter state
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  // Delete modal state
  const [listingToDelete, setListingToDelete] = useState<ListingSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Bulk delete modal state
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const [selection, setSelection] = useState<Selection>(NOTHING_SELECTED);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const toast = useAdminToast();

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const data = await getAllPropertyCategories();
        setCategories(data);
      } catch (err) {
        console.error("Error fetching categories:", err);
      }
    };
    fetchCategories();
  }, []);

  const queryListings = () => {
    let query = getBrowserClient()
      .from("properties")
      .select(LIST_COLUMNS, { count: "exact" })
      .order("created_at", { ascending: false });
    if (searchTerm) query = query.or(`title_bg.ilike.%${searchTerm}%,address_bg.ilike.%${searchTerm}%`);
    if (categoryFilter) query = query.eq("category_id", parseInt(categoryFilter));
    if (statusFilter) query = query.eq("status", statusFilter as ListingSummary["status"]);
    const { from, to } = rowRange(currentPage);
    return query.range(from, to);
  };

  // Fetch listings
  useEffect(() => {
    const fetchListings = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const { data, error: fetchError, count } = await queryListings();
        if (fetchError) throw fetchError;
        setListings(data.map(toSummary));
        setTotalResults(count || 0);
      } catch (err) {
        console.error("Error fetching properties:", err);
        setError(INVENTORY_MESSAGES.loadFailed);
      } finally {
        setIsLoading(false);
      }
    };

    fetchListings();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- queryListings reads only these
  }, [searchTerm, categoryFilter, statusFilter, currentPage]);

  // Clear selection when filters/page change
  useEffect(() => {
    setSelection(NOTHING_SELECTED);
  }, [searchTerm, categoryFilter, statusFilter, currentPage]);

  const confirmDelete = async () => {
    if (!listingToDelete) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/admin/properties/${listingToDelete.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || INVENTORY_MESSAGES.removeFailed);
      }

      setListings((prev) => prev.filter(({ id }) => id !== listingToDelete.id));
      setTotalResults((prev) => prev - 1);
      setListingToDelete(null);
    } catch (err) {
      console.error("Error deleting property:", err);
      toast.error((err as Error).message);
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmBulkDelete = async () => {
    setIsBulkDeleting(true);
    try {
      const response = await fetch("/api/admin/properties/bulk-delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ propertyIds: selection }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || INVENTORY_MESSAGES.removeManyFailed);
      }

      setSuccessMessage(data.message || INVENTORY_MESSAGES.removedMany(data.deleted));

      // Refresh the list; when that fails, the old one stays
      const { data: refreshedData, count } = await queryListings();
      if (refreshedData) {
        setListings(refreshedData.map(toSummary));
        setTotalResults(count || 0);
      }

      setSelection(NOTHING_SELECTED);
      setBulkDeleteModalOpen(false);

      // Clear success message after 5 seconds
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err) {
      console.error("Error bulk deleting properties:", err);
      toast.error((err as Error).message);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  if (error) {
    return (
      <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-800">{error}</p>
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

      {/* Search Bar */}
      <PropertiesSearchBar
        onSearch={setSearchTerm}
        onCategoryFilter={setCategoryFilter}
        onStatusFilter={setStatusFilter}
        categories={categories}
      />

      {/* Success Message */}
      {successMessage && (
        <div role="status" className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
          <p className="text-sm text-green-800">{successMessage}</p>
        </div>
      )}

      {/* Bulk Actions Bar */}
      {selection.length > 0 && (
        <div className="bg-blue-100 border border-blue-200 rounded-lg p-4 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-blue-900">{INVENTORY_MESSAGES.selected(selection.length)}</span>
            <button
              onClick={() => setBulkDeleteModalOpen(true)}
              className="inline-flex items-center px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded-md hover:bg-red-700 transition-colors"
            >
              Изтрий избраните
            </button>
          </div>
          <button
            onClick={() => setSelection(NOTHING_SELECTED)}
            className="inline-flex items-center px-3 py-1.5 bg-gray-500 text-white text-sm font-medium rounded-md hover:bg-gray-600 transition-colors"
          >
            Отмени избора
          </button>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        <div role="status" className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
          <span className="ml-3 text-gray-600">Зареждане...</span>
        </div>
      ) : (
        <>
          {/* Properties Table */}
          <PropertiesTable
            listings={listings}
            selection={selection}
            onSelect={setSelection}
            onEdit={(id) => router.push(`/admin/properties/${id}/edit`)}
            onDelete={(id) => setListingToDelete(listings.find((listing) => listing.id === id) ?? null)}
            onAdd={() => router.push("/admin/properties/new/edit")}
          />

          {/* Pagination */}
          <AdminPagination
            currentPage={currentPage}
            totalPages={pageCount(totalResults)}
            totalResults={totalResults}
            onPageChange={setCurrentPage}
            itemsPerPage={PAGE_SIZE}
          />
        </>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={listingToDelete !== null}
        propertyTitle={listingToDelete?.title || ""}
        onConfirm={confirmDelete}
        onCancel={() => setListingToDelete(null)}
        loading={isDeleting}
      />

      {/* Bulk Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={bulkDeleteModalOpen}
        propertyTitle={INVENTORY_MESSAGES.howMany(selection.length)}
        onConfirm={confirmBulkDelete}
        onCancel={() => setBulkDeleteModalOpen(false)}
        loading={isBulkDeleting}
        isBulk={true}
      />
    </div>
  );
}
