import { useCallback, useEffect, useReducer, useState } from "react";
import { useAdminToast } from "@/components/admin/AdminToast";
import { categoryOptions, supabaseListingReader } from "@/modules/listings/inventory/adapters/browser";
import { httpListingRemover } from "@/modules/listings/inventory/adapters/http/http-listing-remover";
import {
  INITIAL_STATE,
  inventoryReducer,
  type CategoryOption,
  type CategoryOptions,
  type ListingReader,
  type ListingRemover,
} from "@/modules/listings/inventory/application";
import { NOTHING_SELECTED, type ListingQuery, type Selection } from "@/modules/listings/inventory/domain";

interface InventoryPorts {
  reader: ListingReader;
  remover: ListingRemover;
  categories: CategoryOptions;
}

const BROWSER_PORTS: InventoryPorts = {
  reader: supabaseListingReader,
  remover: httpListingRemover,
  categories: categoryOptions,
};

const BANNER_MS = 5000;

/** The list screen without its looks: loads the listings, keeps track of what the admin does, and deletes. */
export function useInventory({ reader, remover, categories: categorySource } = BROWSER_PORTS) {
  const toast = useAdminToast();
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [state, dispatch] = useReducer(inventoryReducer, INITIAL_STATE);
  const { query, selection, pendingDelete, banner } = state;

  useEffect(() => {
    // Without them the list still works, only the filter is empty.
    categorySource.list().then(setCategories, (error) => console.error("Failed to load the categories:", error));
  }, [categorySource]);

  useEffect(() => {
    dispatch({ type: "loadStarted" });
    reader.find(query).then(
      (page) => dispatch({ type: "loaded", page }),
      (error) => {
        console.error("Failed to load the listings:", error);
        dispatch({ type: "loadFailed", message: error.message });
      }
    );
  }, [reader, query]);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => dispatch({ type: "bannerExpired" }), BANNER_MS);
    return () => clearTimeout(timer);
  }, [banner]);

  const changeQuery = useCallback((change: Partial<ListingQuery>) => dispatch({ type: "queryChanged", change }), []);

  async function confirmRemove() {
    if (!pendingDelete) return;
    dispatch({ type: "deleteStarted" });
    try {
      await remover.remove(pendingDelete.id);
      dispatch({ type: "deleted", id: pendingDelete.id });
    } catch (error) {
      console.error("Failed to delete a listing:", error);
      dispatch({ type: "deleteFailed" });
      toast.error((error as Error).message);
    }
  }

  async function confirmRemoveSelected() {
    dispatch({ type: "bulkStarted" });
    try {
      const { message } = await remover.removeMany(selection);
      // When the list can't be loaded again, the old one stays.
      const page = await reader.find(query).catch(() => undefined);
      dispatch({ type: "bulkDeleted", message, page });
    } catch (error) {
      console.error("Failed to delete the selected listings:", error);
      dispatch({ type: "bulkFailed" });
      toast.error((error as Error).message);
    }
  }

  return {
    ...state,
    categories,
    changeQuery,
    select: (selection: Selection) => dispatch({ type: "selectionChanged", selection }),
    clearSelection: () => dispatch({ type: "selectionChanged", selection: NOTHING_SELECTED }),
    askToRemove: (id: number) => dispatch({ type: "deleteAsked", id }),
    cancelRemove: () => dispatch({ type: "deleteCancelled" }),
    confirmRemove,
    askToRemoveSelected: () => dispatch({ type: "bulkAsked" }),
    cancelRemoveSelected: () => dispatch({ type: "bulkCancelled" }),
    confirmRemoveSelected,
  };
}

export type Inventory = ReturnType<typeof useInventory>;
