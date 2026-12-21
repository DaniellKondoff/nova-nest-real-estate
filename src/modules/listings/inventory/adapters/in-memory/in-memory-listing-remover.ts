import type { ListingRemover } from "@/modules/listings/inventory/application";
import { INVENTORY_MESSAGES } from "@/modules/listings/inventory/domain";
import { ListingError } from "@/modules/listings/shared/domain";

/** Deletion for unit tests, without a server. `onRemoved` hears which listings are gone. */
export function createInMemoryListingRemover(onRemoved: (ids: readonly number[]) => void = () => {}) {
  const locked = new Set<number>();

  const remover: ListingRemover = {
    async remove(id) {
      if (locked.has(id)) throw new ListingError("storage", INVENTORY_MESSAGES.filesNotDeleted);
      onRemoved([id]);
    },
    async removeMany(ids) {
      const removed = ids.filter((id) => !locked.has(id));
      if (!removed.length) throw new ListingError("unavailable", INVENTORY_MESSAGES.removeManyFailed);
      onRemoved(removed);
      const { removedMany, removedSome } = INVENTORY_MESSAGES;
      const isComplete = removed.length === ids.length;
      return { message: isComplete ? removedMany(ids.length) : removedSome(removed.length, ids.length), isComplete };
    },
  };
  return {
    remover,
    /** These listings can't be deleted. */
    lock: (...ids: number[]) => ids.forEach((id) => locked.add(id)),
  };
}
