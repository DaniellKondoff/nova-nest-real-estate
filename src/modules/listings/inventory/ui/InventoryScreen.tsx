"use client";

import { useRouter } from "next/navigation";
import AdminPagination from "@/components/admin/AdminPagination";
import { PAGE_SIZE, pageCount } from "@/modules/listings/inventory/domain";
import { BulkActionsBar } from "./BulkActionsBar";
import { InventoryHeading } from "./InventoryHeading";
import { InventoryToolbar } from "./InventoryToolbar";
import { ListingsTable } from "./ListingsTable";
import { LoadError, Loading } from "./LoadState";
import { RemoveDialogs } from "./RemoveDialogs";
import { SuccessBanner } from "./SuccessBanner";
import { useInventory } from "./useInventory";

/** The admin page "Имоти": finds listings and deletes them. */
export default function InventoryScreen() {
  const router = useRouter();
  const inventory = useInventory();

  if (inventory.loadError) return <LoadError message={inventory.loadError} />;

  return (
    <div>
      <InventoryHeading />
      <InventoryToolbar
        categories={inventory.categories}
        onChange={inventory.changeQuery}
        onAdd={() => router.push("/admin/properties/create")}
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
        <>
          <ListingsTable
            listings={inventory.items}
            selection={inventory.selection}
            onSelect={inventory.select}
            onEdit={(id) => router.push(`/admin/properties/${id}/edit`)}
            onDelete={inventory.askToRemove}
            onAdd={() => router.push("/admin/properties/new/edit")}
          />
          <AdminPagination
            currentPage={inventory.query.page}
            totalPages={pageCount(inventory.total)}
            totalResults={inventory.total}
            onPageChange={(page) => inventory.changeQuery({ page })}
            itemsPerPage={PAGE_SIZE}
          />
        </>
      )}
      <RemoveDialogs inventory={inventory} />
    </div>
  );
}
