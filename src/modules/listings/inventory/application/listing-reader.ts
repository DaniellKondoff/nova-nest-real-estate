import type { ListingQuery, ListingSummary } from "@/modules/listings/inventory/domain";

/** One page of the listings that match a query, newest first, and how many match in all. */
export interface ListingPage {
  items: ListingSummary[];
  total: number;
}

export interface ListingReader {
  /** Rejects with an "unavailable" ListingError, also for a page past the last one. */
  find(query: ListingQuery): Promise<ListingPage>;
}
