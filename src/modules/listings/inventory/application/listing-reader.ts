import type { ListingQuery, ListingSummary } from "@/modules/listings/inventory/domain";

/** One page of the listings that match a query, newest first, and how many match in all. */
export interface ListingPage {
  items: ListingSummary[];
  total: number;
}

export interface ListingReader {
  /** A page past the last one has no items, but the real total. Rejects with an "unavailable" ListingError. */
  find(query: ListingQuery): Promise<ListingPage>;
}
