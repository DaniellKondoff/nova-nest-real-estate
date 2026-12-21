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
      banner: null,
    });
  });

  it("shows what was loaded, and drops the selection when it loads again", () => {
    expect(LOADED).toEqual({ ...INITIAL_STATE, ...PAGE, loading: false });
    expect(after(SELECTED, { type: "loadStarted" })).toEqual({ ...LOADED, loading: true });
  });

  it("remembers why loading failed", () => {
    expect(after(INITIAL_STATE, { type: "loadFailed", message: "Няма база" })).toEqual({
      ...INITIAL_STATE,
      loading: false,
      loadError: "Няма база",
    });
  });
});

describe("deleting one listing", () => {
  const ASKED = after(SELECTED, { type: "deleteAsked", id: 2 });

  it("asks about a listing of the page, or stops asking", () => {
    expect(ASKED).toEqual({ ...SELECTED, pendingDelete: listing(2) });
    expect(after(ASKED, { type: "deleteCancelled" })).toEqual(SELECTED);
    expect(after(LOADED, { type: "deleteAsked", id: 99 }).pendingDelete).toBeNull();
  });

  it("quirk: takes it off the page, but not out of the selection", () => {
    const busy = after(ASKED, { type: "deleteStarted" });
    expect(busy).toEqual({ ...ASKED, deleting: true });

    expect(after(busy, { type: "deleted", id: 2 })).toEqual({ ...SELECTED, items: [listing(1), listing(3)], total: 22 });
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

  it("shows the new page and the result, then forgets the result", () => {
    const busy = after(ASKED, { type: "bulkStarted" });
    expect(busy).toEqual({ ...ASKED, bulkDeleting: true });
    const page = { items: [listing(3)], total: 21 };
    const done = after(busy, { type: "bulkDeleted", message: "Готово", page });
    expect(done).toEqual({ ...LOADED, ...page, banner: { text: "Готово" } });

    expect(after(done, { type: "bannerExpired" })).toEqual({ ...LOADED, ...page });
  });

  it("quirk: keeps the old page when there is no new one", () => {
    expect(after(ASKED, { type: "bulkDeleted", message: "Готово" })).toEqual({ ...LOADED, banner: { text: "Готово" } });
  });

  it("keeps asking after a failure", () => {
    expect(after(ASKED, { type: "bulkStarted" }, { type: "bulkFailed" })).toEqual(ASKED);
  });
});
