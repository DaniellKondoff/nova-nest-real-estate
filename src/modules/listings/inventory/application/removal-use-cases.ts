import { INVENTORY_MESSAGES } from "@/modules/listings/inventory/domain";
import type { PublicPages } from "@/modules/listings/shared/application/ports.server";
import { ListingError, type ListingErrorKind } from "@/modules/listings/shared/domain";
import type { ListingPhotoFiles, ListingRecords } from "./ports.server";

interface RemovalConfig {
  records: ListingRecords;
  files: ListingPhotoFiles;
  pages: PublicPages;
}

/** How a removal of several listings went. */
export interface RemovalResult {
  requested: number;
  deleted: number;
}

/** Gives a failure of `work` the message for the admin. */
async function orFail<Result>(work: Promise<Result>, kind: ListingErrorKind, message: string): Promise<Result> {
  try {
    return await work;
  } catch (cause) {
    throw new ListingError(kind, message, { cause });
  }
}

/** Removes listings for good: their rows, and their photos in Storage. */
export function createRemovalUseCases({ records, files, pages }: RemovalConfig) {
  /** The files go first. When the row then can't be deleted, the listing stays without them. */
  async function removeWithFiles(id: number): Promise<void> {
    const urls = await orFail(files.urlsOf(id), "unavailable", INVENTORY_MESSAGES.notDeleted);
    await orFail(files.remove(urls), "storage", INVENTORY_MESSAGES.filesNotDeleted);
    await orFail(records.delete(id), "unavailable", INVENTORY_MESSAGES.notDeleted);
  }

  return {
    async removeOne(id: number): Promise<void> {
      if (!(await records.exists(id))) throw new ListingError("not-found", INVENTORY_MESSAGES.notFound);
      await removeWithFiles(id);
      pages.revalidate();
    },

    /** One after another; a failed one doesn't stop the rest. An id that isn't there counts as deleted. */
    async removeMany(ids: readonly number[]): Promise<RemovalResult> {
      let deleted = 0;
      for (const id of ids) {
        try {
          await removeWithFiles(id);
          deleted++;
        } catch (error) {
          console.error(`Failed to delete listing ${id}:`, error);
        }
      }
      if (deleted > 0) pages.revalidate();
      return { requested: ids.length, deleted };
    },
  };
}
