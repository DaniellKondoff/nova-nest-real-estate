import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import {
  createInMemoryListingReader,
  createInMemoryListingRemover,
  storedListing,
} from "@/modules/listings/inventory/adapters/in-memory";
import { EMPTY_QUERY } from "@/modules/listings/inventory/domain";
import { createRecordingRouter } from "@/test/next-router";
import { useInventory } from "../useInventory";
import { useSearchTerm } from "../useSearchTerm";

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => void vi.useRealTimers());

/** `count` listings; the one with the highest id is the newest. */
function setUp(count = 3, params = "") {
  const list = createInMemoryListingReader(Array.from({ length: count }, (_, index) => storedListing(count - index)));
  const { remover, lock } = createInMemoryListingRemover(list.remove);
  const categories = { list: async () => [{ id: 1, name: "Апартамент" }] };
  const ports = { reader: list.reader, remover, categories };
  const { Wrapper, address, goBack } = createRecordingRouter(`/admin/properties/${params}`);
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(Wrapper, null, createElement(AdminToastProvider, null, children));
  const { result } = renderHook(() => useInventory(ports), { wrapper });
  const ids = () => result.current.items.map(({ id }) => id);
  const loaded = () => waitFor(() => expect(result.current.loading).toBe(false));
  return { result, list, lock, ids, loaded, address, goBack };
}

describe("loading", () => {
  it("loads the first page and the categories", async () => {
    const { result, list, ids, loaded } = setUp();
    expect(result.current).toMatchObject({ loading: true, categories: [] });
    await loaded();

    expect(ids()).toEqual([3, 2, 1]);
    expect(result.current).toMatchObject({ total: 3, categories: [{ id: 1, name: "Апартамент" }] });
    expect(list.queries).toEqual([EMPTY_QUERY]);
  });

  it("loads again when the query changes, not when it stays the same, and drops the selection", async () => {
    const { result, list, ids, loaded } = setUp();
    await loaded();
    act(() => result.current.select([3]));
    act(() => result.current.changeQuery({ search: "" }));
    expect(result.current).toMatchObject({ loading: false, selection: [3] });
    act(() => result.current.changeQuery({ search: "Имот 2" }));

    expect(result.current).toMatchObject({ loading: true, selection: [] });
    await loaded();
    expect(ids()).toEqual([2]);
    expect(list.queries).toHaveLength(2);
  });

  it("says when the list can't be loaded", async () => {
    const { result, list, loaded } = setUp();
    await loaded();
    list.failNext();
    act(() => result.current.changeQuery({ search: "2" }));
    await loaded();

    expect(result.current.loadError).toBe("Грешка при зареждане на имотите");
  });
});

describe("deleting one listing", () => {
  it("asks, deletes, and doesn't load the list again", async () => {
    const { result, list, ids, loaded } = setUp();
    await loaded();
    act(() => result.current.askToRemove(2));
    expect(result.current.pendingDelete).toMatchObject({ id: 2, title: "Имот 2" });
    await act(() => result.current.confirmRemove());

    expect(ids()).toEqual([3, 1]);
    expect(result.current).toMatchObject({ total: 2, pendingDelete: null, deleting: false });
    expect(list.queries).toHaveLength(1);
  });

  it("does nothing when it wasn't asked to, or was cancelled", async () => {
    const { result, ids, loaded } = setUp();
    await loaded();
    act(() => result.current.askToRemove(2));
    act(() => result.current.cancelRemove());
    await act(() => result.current.confirmRemove());

    expect(ids()).toEqual([3, 2, 1]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("is busy meanwhile, and shows why it failed", async () => {
    const { result, lock, loaded } = setUp();
    await loaded();
    lock(2);
    act(() => result.current.askToRemove(2));
    let removing!: Promise<void>;
    act(() => void (removing = result.current.confirmRemove()));
    expect(result.current.deleting).toBe(true);
    await act(() => removing);

    expect(screen.getByRole("alert")).toHaveTextContent("Грешка при изтриване на снимките от хранилището");
    expect(result.current).toMatchObject({ deleting: false, total: 3, pendingDelete: { id: 2 } });
  });
});

describe("deleting the selected listings", () => {
  it("deletes them, loads the list again, and says so for 5 seconds", async () => {
    const { result, ids, loaded } = setUp(22);
    await loaded();
    act(() => result.current.select([22, 21]));
    act(() => result.current.askToRemoveSelected());
    expect(result.current.bulkConfirmOpen).toBe(true);
    await act(() => result.current.confirmRemoveSelected());

    expect(ids()).toHaveLength(20);
    expect(result.current).toMatchObject({ total: 20, selection: [], bulkConfirmOpen: false, bulkDeleting: false });
    expect(result.current.banner).toEqual({ text: "Успешно изтрити 2 имота" });
    act(() => vi.advanceTimersByTime(4900));
    expect(result.current.banner).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.banner).toBeNull();
  });

  it("can be cancelled", async () => {
    const { result, loaded } = setUp();
    await loaded();
    act(() => result.current.select([1]));
    act(() => result.current.askToRemoveSelected());
    act(() => result.current.cancelRemoveSelected());

    expect(result.current).toMatchObject({ bulkConfirmOpen: false, selection: [1], total: 3 });
  });

  it("is busy meanwhile, and shows why it failed", async () => {
    const { result, lock, loaded } = setUp();
    await loaded();
    lock(1);
    act(() => result.current.select([1]));
    act(() => result.current.askToRemoveSelected());
    let removing!: Promise<void>;
    act(() => void (removing = result.current.confirmRemoveSelected()));
    expect(result.current.bulkDeleting).toBe(true);
    await act(() => removing);

    expect(screen.getByRole("alert")).toHaveTextContent("Грешка при изтриване на имотите");
    expect(result.current).toMatchObject({ bulkDeleting: false, bulkConfirmOpen: true, selection: [1], banner: null });
  });

  it("quirk: keeps the old list when it can't be loaded again", async () => {
    const { result, list, ids, loaded } = setUp();
    await loaded();
    act(() => result.current.select([1]));
    list.failNext();
    await act(() => result.current.confirmRemoveSelected());

    expect(ids()).toEqual([3, 2, 1]);
    expect(result.current).toMatchObject({ selection: [], loadError: null });
  });
});

describe("the query in the address", () => {
  it("starts with the address, and writes changes to it", async () => {
    const { result, address, loaded } = setUp(3, "?status=available&page=1");
    await loaded();
    expect(result.current.query).toEqual({ ...EMPTY_QUERY, status: "available" });
    act(() => result.current.changeQuery({ categoryId: 1 }));
    expect(address()).toBe("/admin/properties/?category=1&status=available");
    act(() => result.current.changeQuery({ categoryId: null, status: null }));

    expect(address()).toBe("/admin/properties/");
    expect(result.current.query).toEqual(EMPTY_QUERY);
  });

  it("keeps a change made before the address has followed the one before it", async () => {
    const { result, address, loaded } = setUp();
    await loaded();
    act(() => {
      result.current.changeQuery({ categoryId: 1 });
      result.current.changeQuery({ status: "sold" });
    });

    expect(address()).toBe("/admin/properties/?category=1&status=sold");
  });

  it("goes back over filters and pages, but not over what was typed", async () => {
    const { result, address, goBack, loaded } = setUp();
    await loaded();
    act(() => result.current.changeQuery({ status: "available" }));
    act(() => result.current.changeQuery({ search: "И" }));
    act(() => result.current.changeQuery({ search: "Имот" }));
    act(() => result.current.changeQuery({ search: "", status: "sold" }));
    goBack();
    expect(result.current.query).toEqual({ ...EMPTY_QUERY, search: "Имот", status: "available" });
    goBack();

    expect(address()).toBe("/admin/properties/");
    act(() => result.current.changeQuery({ status: "available" }));
    expect(address()).toBe("/admin/properties/?status=available");
  });
});

describe("useSearchTerm", () => {
  function setUpTerm(search = "") {
    const searches: string[] = [];
    const onSearch = (term: string) => void searches.push(term);
    const { result, rerender } = renderHook((props) => useSearchTerm(props.search, onSearch), { initialProps: { search } });
    const type = (term: string) => act(() => result.current[1](term));
    const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    return { searches, type, pass, term: () => result.current[0], arrive: (search: string) => rerender({ search }) };
  }

  it("searches 300 ms after the last change", () => {
    const { searches, type, pass, term } = setUpTerm("двор");
    pass(400);
    type("къ");
    pass(200);
    type("къща");
    pass(299);
    expect(term()).toBe("къща");
    expect(searches).toEqual([]);
    pass(1);

    expect(searches).toEqual(["къща"]);
    pass(1000);
    expect(searches).toHaveLength(1);
  });

  it("keeps what was typed while its own search arrives", () => {
    const { searches, type, pass, term, arrive } = setUpTerm();
    type("къ");
    pass(300);
    type("къща");
    arrive("къ");
    expect(term()).toBe("къща");
    pass(300);

    expect(searches).toEqual(["къ", "къща"]);
  });

  it("follows a search changed from outside, without searching again", () => {
    const { searches, type, pass, term, arrive } = setUpTerm();
    type("къща");
    pass(300);
    arrive("къща");
    arrive("");
    expect(term()).toBe("");
    pass(1000);

    expect(searches).toEqual(["къща"]);
  });
});
