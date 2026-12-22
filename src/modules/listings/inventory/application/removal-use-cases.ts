import { INVENTORY_MESSAGES } from "@/modules/listings/inventory/domain";
import type { PublicPages } from "@/modules/listings/shared/application/ports.server";
import { ListingError } from "@/modules/listings/shared/domain";
import type { ListingPhotoFiles, ListingRecords } from "./ports.server";

interface RemovalConfig {
  records: ListingRecords;
  files: ListingPhotoFiles;
  pages: PublicPages;
}

/** How a removal of several listings went: how many are gone, weren't there, and couldn't be deleted. */
export interface RemovalResult {
  deleted: number;
  notFound: number;
  failed: number;
}

/** Removes listings for good: their rows, and their photos in Storage. */
export function createRemovalUseCases({ records, files, pages }: RemovalConfig) {
  /** The row goes first, so a failure never leaves a listing without its photos. False when it isn't there. */
  async function removeWithFiles(id: number): Promise<boolean> {
    if (!(await records.exists(id))) return false;
    let urls: string[];
    try {
      // The rows of the photos go with the listing, so ask for their addresses before.
      urls = await files.urlsOf(id);
      await records.delete(id);
    } catch (cause) {
      throw new ListingError("unavailable", INVENTORY_MESSAGES.notDeleted, { cause });
    }
    try {
      await files.remove(urls);
    } catch (error) {
      // A file left behind harms nobody.
      console.error(`Failed to remove the photo files of listing ${id}:`, urls, error);
    }
    return true;
  }

  return {
    async removeOne(id: number): Promise<void> {
      if (!(await removeWithFiles(id))) throw new ListingError("not-found", INVENTORY_MESSAGES.notFound);
      pages.revalidate();
    },

    /** One after another; a failed one doesn't stop the rest. A repeated id counts once. */
    async removeMany(ids: readonly number[]): Promise<RemovalResult> {
      const result: RemovalResult = { deleted: 0, notFound: 0, failed: 0 };
      for (const id of new Set(ids)) {
        try {
          result[(await removeWithFiles(id)) ? "deleted" : "notFound"]++;
        } catch (error) {
          console.error(`Failed to delete listing ${id}:`, error);
          result.failed++;
        }
      }
      if (result.deleted > 0) pages.revalidate();
      return result;
    },
  };
}
