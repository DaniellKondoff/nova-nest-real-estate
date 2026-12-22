import { useCallback, useEffect, useReducer, useRef, useState } from "react";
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
import { INVENTORY_MESSAGES, NOTHING_SELECTED, pageCount, type Selection } from "@/modules/listings/inventory/domain";
import { useInventoryQuery } from "./useInventoryQuery";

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

/** The list screen without its looks: loads the listings, keeps track of what the admin does, and deletes. */
export function useInventory({ reader, remover, categories: categorySource } = BROWSER_PORTS) {
  const toast = useAdminToast();
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [state, dispatch] = useReducer(inventoryReducer, INITIAL_STATE);
  const { selection, pendingDelete } = state;
  const { query, changeQuery, correctPage } = useInventoryQuery();

  useEffect(() => {
    // Without them the list still works, only the filter is empty.
    categorySource.list().then(setCategories, (error) => console.error("Failed to load the categories:", error));
  }, [categorySource]);

  // Only the answer to the latest request counts; an older one can come later.
  const latestRequest = useRef(0);
  const abandonRequest = useCallback(() => void latestRequest.current++, []);

  /** Loads the list without hiding the one that is shown. */
  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    const isOutdated = () => request !== latestRequest.current;
    try {
      const page = await reader.find(query);
      if (isOutdated()) return;
      const lastPage = Math.max(1, pageCount(page.total));
      // The page can be gone, for example because its last listing was deleted.
      if (query.page > lastPage) correctPage(lastPage);
      else dispatch({ type: "loaded", page });
    } catch (error) {
      if (isOutdated()) return;
      console.error("Failed to load the listings:", error);
      dispatch({ type: "loadFailed", message: (error as Error).message });
    }
  }, [reader, query, correctPage]);

  const load = useCallback(() => {
    dispatch({ type: "loadStarted" });
    void refresh();
  }, [refresh]);

  useEffect(() => {
    load();
    return abandonRequest;
  }, [load, abandonRequest]);

  async function confirmRemove() {
    if (!pendingDelete) return;
    const { id } = pendingDelete;
    dispatch({ type: "deleteStarted" });
    try {
      await remover.remove(id);
    } catch (error) {
      console.error("Failed to delete a listing:", error);
      dispatch({ type: "deleteFailed" });
      return toast.error((error as Error).message);
    }
    dispatch({ type: "removed", ids: [id] });
    toast.success(INVENTORY_MESSAGES.removed);
    await refresh();
  }

  async function confirmRemoveSelected() {
    dispatch({ type: "bulkStarted" });
    try {
      const { message, isComplete } = await remover.removeMany(selection);
      // After a partial removal only the new list tells which ones are gone.
      dispatch({ type: "removed", ids: isComplete ? selection : [] });
      dispatch({ type: "selectionChanged", selection: NOTHING_SELECTED });
      toast[isComplete ? "success" : "error"](message);
    } catch (error) {
      console.error("Failed to delete the selected listings:", error);
      dispatch({ type: "bulkFailed" });
      return toast.error((error as Error).message);
    }
    await refresh();
  }

  return {
    ...state,
    query,
    categories,
    changeQuery,
    reload: load,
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
