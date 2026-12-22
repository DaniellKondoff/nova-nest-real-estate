import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import { INVENTORY_MESSAGES } from "@/modules/listings/inventory/domain";
import type { Inventory } from "./useInventory";

/** The questions before one listing, or the selected ones, are deleted. The first one has the dialog's own text. */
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
      title={INVENTORY_MESSAGES.removeManyTitle}
      message={INVENTORY_MESSAGES.removeManyQuestion(inventory.selection.length)}
      propertyTitle=""
      onConfirm={inventory.confirmRemoveSelected}
      onCancel={inventory.cancelRemoveSelected}
      loading={inventory.bulkDeleting}
      isBulk
    />
  </>
);
