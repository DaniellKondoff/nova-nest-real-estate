import type { ListingReader } from "@/modules/listings/inventory/application";
import { INVENTORY_MESSAGES, rowRange, type ListingQuery, type ListingSummary } from "@/modules/listings/inventory/domain";
import { ListingError } from "@/modules/listings/shared/domain";

/** A listing with what the list searches in but doesn't show. */
export type StoredListing = ListingSummary & { address: string; categoryId: number };

export const storedListing = (id: number, values: Partial<StoredListing> = {}): StoredListing => ({
  id,
  title: `Имот ${id}`,
  priceEur: 95000,
  priceBgn: null,
  status: "available",
  viewCount: 0,
  categoryName: "Апартамент",
  neighborhoodName: "Лозенец",
  thumbnailUrl: "/images/logo.png",
  address: "ул. Бор 3",
  categoryId: 1,
  ...values,
});

/** The list for unit tests, without a database. Listings are given newest first. */
export function createInMemoryListingReader(stored: readonly StoredListing[] = []) {
  let listings = [...stored];
  let failing = false;
  const queries: ListingQuery[] = [];

  const reader: ListingReader = {
    async find(query) {
      queries.push(query);
      const matches = listings.filter(
        ({ title, address, categoryId, status }) =>
          [title, address].some((text) => text.toLowerCase().includes(query.search.toLowerCase())) &&
          (query.categoryId === null || query.categoryId === categoryId) &&
          (query.status === null || query.status === status)
      );
      const { from, to } = rowRange(query.page);
      if (failing || from > matches.length) {
        failing = false;
        throw new ListingError("unavailable", INVENTORY_MESSAGES.loadFailed);
      }
      const items = matches.slice(from, to + 1).map(({ address: _address, categoryId: _categoryId, ...summary }) => summary);
      return { items, total: matches.length };
    },
  };
  return {
    reader,
    /** Every query so far, oldest first. */
    queries,
    remove: (ids: readonly number[]) => void (listings = listings.filter(({ id }) => !ids.includes(id))),
    failNext: () => void (failing = true),
  };
}
