import type { ListingRemover } from "@/modules/listings/inventory/application";
import { INVENTORY_MESSAGES } from "@/modules/listings/inventory/domain";
import { propertyGateway } from "@/modules/listings/property";
import { ListingError } from "@/modules/listings/shared/domain";

export const httpListingRemover: ListingRemover = {
  remove: (id) => propertyGateway.remove(id),

  async removeMany(ids) {
    const response = await fetch("/api/admin/properties/bulk-delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyIds: ids }),
    });
    const { error, message, deleted, failed } = await response.json();
    if (!response.ok) throw new ListingError("unavailable", error || INVENTORY_MESSAGES.removeManyFailed);
    return { message: message || INVENTORY_MESSAGES.removedMany(deleted), isComplete: !failed };
  },
};
