"use client";

import { useRouter } from "next/navigation";
import { Suspense } from "react";
import AdminPagination from "@/components/admin/AdminPagination";
import { NO_FILTERS, PAGE_SIZE, isFiltered, pageCount } from "@/modules/listings/inventory/domain";
import { BulkActionsBar } from "./BulkActionsBar";
import { EmptyList } from "./EmptyList";
import { InventoryHeading } from "./InventoryHeading";
import { InventoryToolbar } from "./InventoryToolbar";
import { ListingsTable } from "./ListingsTable";
import { LoadError, Loading } from "./LoadState";
import { RemoveDialogs } from "./RemoveDialogs";
import { SuccessBanner } from "./SuccessBanner";
import { useInventory, type Inventory } from "./useInventory";

/** The admin page "Имоти": finds listings and deletes them. */
export default function InventoryScreen() {
  // The build renders the page without an address, so what reads the address needs a fallback.
  return (
    <Suspense fallback={<Loading />}>
      <InventoryPage />
    </Suspense>
  );
}

function InventoryPage() {
  const router = useRouter();
  const inventory = useInventory();
  const addListing = () => router.push("/admin/properties/create");

  if (inventory.loadError) return <LoadError message={inventory.loadError} />;

  return (
    <div>
      <InventoryHeading />
      <InventoryToolbar
        query={inventory.query}
        categories={inventory.categories}
        onChange={inventory.changeQuery}
        onAdd={addListing}
      />
      {inventory.banner && <SuccessBanner text={inventory.banner.text} />}
      <BulkActionsBar
        selection={inventory.selection}
        onDelete={inventory.askToRemoveSelected}
        onClear={inventory.clearSelection}
      />
      {inventory.loading ? (
        <Loading />
      ) : (
        <Results
          inventory={inventory}
          onAdd={addListing}
          onEdit={(id) => router.push(`/admin/properties/${id}/edit`)}
        />
      )}
      <RemoveDialogs inventory={inventory} />
    </div>
  );
}

interface ResultsProps {
  inventory: Inventory;
  onAdd: () => void;
  onEdit: (id: number) => void;
}

function Results({ inventory, onAdd, onEdit }: ResultsProps) {
  const { items, total, query, changeQuery } = inventory;
  return (
    <>
      {items.length === 0 ? (
        <EmptyList isFiltered={isFiltered(query)} onAdd={onAdd} onClearFilters={() => changeQuery(NO_FILTERS)} />
      ) : (
        <ListingsTable
          listings={items}
          selection={inventory.selection}
          onSelect={inventory.select}
          onEdit={onEdit}
          onDelete={inventory.askToRemove}
        />
      )}
      <AdminPagination
        currentPage={query.page}
        totalPages={pageCount(total)}
        totalResults={total}
        onPageChange={(page) => changeQuery({ page })}
        itemsPerPage={PAGE_SIZE}
      />
    </>
  );
}
