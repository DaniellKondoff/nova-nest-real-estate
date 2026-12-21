import type { ListingStatus } from "@/modules/listings/shared/domain";

/** Which listings the admin wants to see. */
export interface ListingQuery {
  /** A part of the title or the address. */
  search: string;
  categoryId: number | null;
  status: ListingStatus | null;
  /** The first page is 1. */
  page: number;
}

export const EMPTY_QUERY: ListingQuery = { search: "", categoryId: null, status: null, page: 1 };

export const PAGE_SIZE = 20;

/** The rows of a page, both ends included, counted from 0. */
export function rowRange(page: number): { from: number; to: number } {
  const from = (page - 1) * PAGE_SIZE;
  return { from, to: from + PAGE_SIZE - 1 };
}

export const pageCount = (total: number): number => Math.ceil(total / PAGE_SIZE);
