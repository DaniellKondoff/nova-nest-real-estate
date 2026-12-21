import { NOTHING_SELECTED, type ListingSummary, type Selection } from "@/modules/listings/inventory/domain";
import type { ListingPage } from "./listing-reader";

/** Everything the list screen remembers, but for the query: that is in the page's address. */
export interface InventoryState extends ListingPage {
  loading: boolean;
  loadError: string | null;
  selection: Selection;
  /** The listing the admin is asked about. */
  pendingDelete: ListingSummary | null;
  deleting: boolean;
  bulkConfirmOpen: boolean;
  bulkDeleting: boolean;
}

export type InventoryAction =
  | { type: "loadStarted" }
  | { type: "loaded"; page: ListingPage }
  | { type: "loadFailed"; message: string }
  | { type: "selectionChanged"; selection: Selection }
  | { type: "deleteAsked"; id: number }
  | { type: "deleteCancelled" }
  | { type: "deleteStarted" }
  | { type: "deleteFailed" }
  | { type: "bulkAsked" }
  | { type: "bulkCancelled" }
  | { type: "bulkStarted" }
  | { type: "bulkFailed" }
  /** These listings are gone. The list is loaded again after it. */
  | { type: "removed"; ids: readonly number[] };

export const INITIAL_STATE: InventoryState = {
  items: [],
  total: 0,
  loading: true,
  loadError: null,
  selection: NOTHING_SELECTED,
  pendingDelete: null,
  deleting: false,
  bulkConfirmOpen: false,
  bulkDeleting: false,
};

export function inventoryReducer(state: InventoryState, action: InventoryAction): InventoryState {
  switch (action.type) {
    case "loadStarted":
      return { ...state, loading: true, loadError: null, selection: NOTHING_SELECTED };
    case "loaded":
      return { ...state, ...action.page, loading: false, loadError: null };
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
    case "deleteFailed":
      return { ...state, deleting: false };

    case "bulkAsked":
      return { ...state, bulkConfirmOpen: true };
    case "bulkCancelled":
      return { ...state, bulkConfirmOpen: false };
    case "bulkStarted":
      return { ...state, bulkDeleting: true };
    case "bulkFailed":
      return { ...state, bulkDeleting: false };

    case "removed": {
      const items = state.items.filter(({ id }) => !action.ids.includes(id));
      return {
        ...state,
        items,
        total: state.total - (state.items.length - items.length),
        // An empty page may still get listings from the next one, so it isn't shown as empty yet.
        loading: items.length === 0,
        selection: state.selection.filter((id) => !action.ids.includes(id)),
        pendingDelete: null,
        deleting: false,
        bulkConfirmOpen: false,
        bulkDeleting: false,
      };
    }
  }
}
