import type { ListingRemover } from "@/modules/listings/inventory/application";
import { INVENTORY_MESSAGES, removalMessage } from "@/modules/listings/inventory/domain";
import { propertyGateway } from "@/modules/listings/property";
import { ListingError } from "@/modules/listings/shared/domain";

/** Without a connection, or with an answer that isn't JSON, the browser's English error gives way to `message`. */
async function orSay<Result>(message: string, work: Promise<Result>): Promise<Result> {
  try {
    return await work;
  } catch (error) {
    throw error instanceof ListingError ? error : new ListingError("unavailable", message, { cause: error });
  }
}

async function removeMany(ids: readonly number[]) {
  const response = await fetch("/api/admin/properties/bulk-delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ propertyIds: ids }),
  });
  const { error, message, deleted, notFound, failed } = await response.json();
  if (!response.ok) throw new ListingError("unavailable", error || INVENTORY_MESSAGES.removeManyFailed);
  return { message: message || removalMessage({ deleted, notFound, failed }), isComplete: !notFound && !failed };
}

export const httpListingRemover: ListingRemover = {
  remove: (id) => orSay(INVENTORY_MESSAGES.removeFailed, propertyGateway.remove(id)),
  removeMany: (ids) => orSay(INVENTORY_MESSAGES.removeManyFailed, removeMany(ids)),
};
