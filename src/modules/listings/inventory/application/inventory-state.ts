import {
  EMPTY_QUERY,
  NOTHING_SELECTED,
  type ListingQuery,
  type ListingSummary,
  type Selection,
} from "@/modules/listings/inventory/domain";
import type { ListingPage } from "./listing-reader";

/** Everything the list screen remembers. */
export interface InventoryState extends ListingPage {
  query: ListingQuery;
  loading: boolean;
  loadError: string | null;
  selection: Selection;
  /** The listing the admin is asked about. */
  pendingDelete: ListingSummary | null;
  deleting: boolean;
  bulkConfirmOpen: boolean;
  bulkDeleting: boolean;
  /** The result of a bulk deletion, for a moment. */
  banner: { text: string } | null;
}

export type InventoryAction =
  | { type: "queryChanged"; change: Partial<ListingQuery> }
  | { type: "loadStarted" }
  | { type: "loaded"; page: ListingPage }
  | { type: "loadFailed"; message: string }
  | { type: "selectionChanged"; selection: Selection }
  | { type: "deleteAsked"; id: number }
  | { type: "deleteCancelled" }
  | { type: "deleteStarted" }
  | { type: "deleted"; id: number }
  | { type: "deleteFailed" }
  | { type: "bulkAsked" }
  | { type: "bulkCancelled" }
  | { type: "bulkStarted" }
  /** Without a page the list couldn't be loaded again. */
  | { type: "bulkDeleted"; message: string; page?: ListingPage }
  | { type: "bulkFailed" }
  | { type: "bannerExpired" };

export const INITIAL_STATE: InventoryState = {
  query: EMPTY_QUERY,
  items: [],
  total: 0,
  loading: true,
  loadError: null,
  selection: NOTHING_SELECTED,
  pendingDelete: null,
  deleting: false,
  bulkConfirmOpen: false,
  bulkDeleting: false,
  banner: null,
};

export function inventoryReducer(state: InventoryState, action: InventoryAction): InventoryState {
  switch (action.type) {
    case "queryChanged": {
      const query = { ...state.query, ...action.change };
      const isSame = (Object.keys(query) as (keyof ListingQuery)[]).every((key) => query[key] === state.query[key]);
      // The page number stays, also when a filter changes.
      return isSame ? state : { ...state, query, selection: NOTHING_SELECTED };
    }
    case "loadStarted":
      return { ...state, loading: true };
    case "loaded":
      return { ...state, ...action.page, loading: false };
    case "loadFailed":
      return { ...state, loading: false, loadError: action.message };

    case "selectionChanged":
      return { ...state, selection: action.selection };

    case "deleteAsked":
      return { ...state, pendingDelete: state.items.find(({ id }) => id === action.id) ?? null };
    case "deleteCancelled":
      return { ...state, pendingDelete: null };
    case "deleteStarted":
      return { ...state, deleting: true };
    case "deleted":
      // Nothing is loaded again, and the listing stays in the selection.
      return {
        ...state,
        items: state.items.filter(({ id }) => id !== action.id),
        total: state.total - 1,
        pendingDelete: null,
        deleting: false,
      };
    case "deleteFailed":
      return { ...state, deleting: false };

    case "bulkAsked":
      return { ...state, bulkConfirmOpen: true };
    case "bulkCancelled":
      return { ...state, bulkConfirmOpen: false };
    case "bulkStarted":
      return { ...state, bulkDeleting: true };
    case "bulkDeleted":
      return {
        ...state,
        ...action.page,
        selection: NOTHING_SELECTED,
        bulkConfirmOpen: false,
        bulkDeleting: false,
        banner: { text: action.message },
      };
    case "bulkFailed":
      return { ...state, bulkDeleting: false };
    case "bannerExpired":
      return { ...state, banner: null };
  }
}
