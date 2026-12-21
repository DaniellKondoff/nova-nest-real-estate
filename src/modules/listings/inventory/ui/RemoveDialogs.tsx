import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import { INVENTORY_MESSAGES } from "@/modules/listings/inventory/domain";
import type { Inventory } from "./useInventory";

/** The questions before one listing, or the selected ones, are deleted. */
export const RemoveDialogs = ({ inventory }: { inventory: Inventory }) => (
  <>
    <DeleteConfirmModal
      isOpen={inventory.pendingDelete !== null}
      propertyTitle={inventory.pendingDelete?.title ?? ""}
      onConfirm={inventory.confirmRemove}
      onCancel={inventory.cancelRemove}
      loading={inventory.deleting}
    />
    <DeleteConfirmModal
      isOpen={inventory.bulkConfirmOpen}
      propertyTitle={INVENTORY_MESSAGES.howMany(inventory.selection.length)}
      onConfirm={inventory.confirmRemoveSelected}
      onCancel={inventory.cancelRemoveSelected}
      loading={inventory.bulkDeleting}
      isBulk
    />
  </>
);
