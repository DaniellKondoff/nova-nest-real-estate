import type { ListingStatus } from "@/modules/listings/shared/domain";
import { STATUS_FILTERS } from "./status-labels";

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

export const NO_FILTERS = { search: "", categoryId: null, status: null } satisfies Partial<ListingQuery>;

export const isFiltered = ({ search, categoryId, status }: ListingQuery): boolean =>
  search !== "" || categoryId !== null || status !== null;

/** Applies a change. Other filters give another list, which starts at its first page. The same query comes back as it is. */
export function changedQuery(query: ListingQuery, change: Partial<ListingQuery>): ListingQuery {
  const isSame = (Object.keys(change) as (keyof ListingQuery)[]).every((key) => change[key] === query[key]);
  return isSame ? query : { ...query, page: 1, ...change };
}

/** The query as the part of the page's address after "?"; empty for the first page of everything. */
export function queryToParams({ search, categoryId, status, page }: ListingQuery): string {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (categoryId !== null) params.set("category", String(categoryId));
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  return params.toString();
}

const positiveNumber = (text: string | null) => (text && /^[1-9]\d*$/.test(text) ? Number(text) : null);

/** Reads an address, also one typed by hand: what makes no sense is left out. */
export function queryFromParams(text: string): ListingQuery {
  const params = new URLSearchParams(text);
  return {
    search: params.get("q") ?? "",
    categoryId: positiveNumber(params.get("category")),
    status: STATUS_FILTERS.find(({ status }) => status === params.get("status"))?.status ?? null,
    page: positiveNumber(params.get("page")) ?? 1,
  };
}

export const PAGE_SIZE = 20;

/** The rows of a page, both ends included, counted from 0. */
export function rowRange(page: number): { from: number; to: number } {
  const from = (page - 1) * PAGE_SIZE;
  return { from, to: from + PAGE_SIZE - 1 };
}

export const pageCount = (total: number): number => Math.ceil(total / PAGE_SIZE);
