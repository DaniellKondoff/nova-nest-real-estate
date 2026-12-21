// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { ListingSummary } from "@/modules/listings/inventory/domain";
import { INITIAL_STATE, inventoryReducer, type InventoryAction, type InventoryState } from "..";

const listing = (id: number) => ({ id, title: `Имот ${id}` }) as ListingSummary;
const PAGE = { items: [listing(1), listing(2), listing(3)], total: 23 };

const after = (state: InventoryState, ...actions: InventoryAction[]) => actions.reduce(inventoryReducer, state);
const LOADED = after(INITIAL_STATE, { type: "loaded", page: PAGE });
const SELECTED = after(LOADED, { type: "selectionChanged", selection: [1, 2] });

describe("loading", () => {
  it("starts empty and loading", () => {
    expect(INITIAL_STATE).toEqual({
      items: [],
      total: 0,
      loading: true,
      loadError: null,
      selection: [],
      pendingDelete: null,
      deleting: false,
      bulkConfirmOpen: false,
      bulkDeleting: false,
    });
  });

  it("shows what was loaded, and drops the selection when it loads again", () => {
    expect(LOADED).toEqual({ ...INITIAL_STATE, ...PAGE, loading: false });
    expect(after(SELECTED, { type: "loadStarted" })).toEqual({ ...LOADED, loading: true });
  });

  it("remembers why loading failed, until it tries again or succeeds", () => {
    const failed = after(INITIAL_STATE, { type: "loadFailed", message: "Няма база" });
    expect(failed).toEqual({ ...INITIAL_STATE, loading: false, loadError: "Няма база" });

    expect(after(failed, { type: "loadStarted" })).toEqual(INITIAL_STATE);
    expect(after(failed, { type: "loaded", page: PAGE })).toEqual(LOADED);
  });
});

describe("deleting one listing", () => {
  const ASKED = after(SELECTED, { type: "deleteAsked", id: 2 });

  it("asks about a listing of the page, or stops asking", () => {
    expect(ASKED).toEqual({ ...SELECTED, pendingDelete: listing(2) });
    expect(after(ASKED, { type: "deleteCancelled" })).toEqual(SELECTED);
    expect(after(LOADED, { type: "deleteAsked", id: 99 }).pendingDelete).toBeNull();
  });

  it("takes it off the page and out of the selection", () => {
    const busy = after(ASKED, { type: "deleteStarted" });
    expect(busy).toEqual({ ...ASKED, deleting: true });

    expect(after(busy, { type: "removed", ids: [2] })).toEqual({
      ...LOADED,
      items: [listing(1), listing(3)],
      total: 22,
      selection: [1],
    });
  });

  it("keeps asking after a failure", () => {
    expect(after(ASKED, { type: "deleteStarted" }, { type: "deleteFailed" })).toEqual(ASKED);
  });
});

describe("deleting the selected listings", () => {
  const ASKED = after(SELECTED, { type: "bulkAsked" });

  it("asks, or stops asking", () => {
    expect(ASKED).toEqual({ ...SELECTED, bulkConfirmOpen: true });
    expect(after(ASKED, { type: "bulkCancelled" })).toEqual(SELECTED);
  });

  it("takes them off the page", () => {
    const busy = after(ASKED, { type: "bulkStarted" });
    expect(busy).toEqual({ ...ASKED, bulkDeleting: true });

    expect(after(busy, { type: "removed", ids: [1, 2] })).toEqual({ ...LOADED, items: [listing(3)], total: 21 });
  });

  it("is loading rather than empty when the page has none left", () => {
    expect(after(ASKED, { type: "removed", ids: [1, 2, 3] })).toEqual({
      ...LOADED,
      items: [],
      total: 20,
      loading: true,
    });
  });

  it("keeps asking after a failure", () => {
    expect(after(ASKED, { type: "bulkStarted" }, { type: "bulkFailed" })).toEqual(ASKED);
  });
});
