import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import {
  createInMemoryListingReader,
  createInMemoryListingRemover,
  storedListing,
} from "@/modules/listings/inventory/adapters/in-memory";
import { EMPTY_QUERY } from "@/modules/listings/inventory/domain";
import { useDebouncedValue } from "../useDebouncedValue";
import { useInventory } from "../useInventory";

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => void vi.useRealTimers());

/** `count` listings; the one with the highest id is the newest. */
function setUp(count = 3) {
  const list = createInMemoryListingReader(Array.from({ length: count }, (_, index) => storedListing(count - index)));
  const { remover, lock } = createInMemoryListingRemover(list.remove);
  const categories = { list: async () => [{ id: 1, name: "Апартамент" }] };
  const ports = { reader: list.reader, remover, categories };
  const { result } = renderHook(() => useInventory(ports), { wrapper: AdminToastProvider });
  const ids = () => result.current.items.map(({ id }) => id);
  return { result, list, lock, ports, ids, loaded: () => waitFor(() => expect(result.current.loading).toBe(false)) };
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

describe("useDebouncedValue", () => {
  it("follows once the value stays the same", () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), { initialProps: { value: "" } });
    rerender({ value: "к" });
    act(() => vi.advanceTimersByTime(200));
    rerender({ value: "къ" });
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe("");

    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe("къ");
  });
});
