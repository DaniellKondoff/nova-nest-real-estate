import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createInMemoryGateway } from "@/modules/catalogue/shared/adapters/in-memory";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import { useCatalogueManager, type CatalogueManagerConfig } from "..";

type Term = { id: number; name: string; active: boolean };
type Draft = { name: string };
type CreateBody = { name: string; active: boolean };
type UpdateBody = Partial<CreateBody>;
type Config = CatalogueManagerConfig<Term, Draft, CreateBody, UpdateBody>;

const PARKING: Term = { id: 1, name: "Паркинг", active: true };
const ELEVATOR: Term = { id: 2, name: "Асансьор", active: false };
const BROKEN = new CatalogueError("unavailable", "Грешка");

function inMemory(usedIds: number[] = []) {
  return createInMemoryGateway<Term, CreateBody, UpdateBody>({
    seed: [PARKING, ELEVATOR],
    usedIds,
    messages: { notFound: "Няма такъв", inUse: "Използва се" },
    toTerm: (id, body) => ({ id, ...body }),
    applyUpdate: (term, body) => ({ ...term, ...body }),
  });
}

const configFor = (gateway: Config["gateway"], overrides: Partial<Config> = {}): Config => ({
  gateway,
  emptyDraft: { name: "" },
  toDraft: (term) => ({ name: term.name }),
  validate: (draft) => (draft.name ? {} : { name: "Задължително" }),
  toCreateBody: (draft) => ({ ...draft, active: true }),
  toUpdateBody: (draft) => ({ name: draft.name }),
  toggleActive: (term) => ({ active: !term.active }),
  logLabel: "things",
  ...overrides,
});

async function renderManager(overrides: Partial<Config> = {}, backend = inMemory()) {
  const { result } = renderHook(() => useCatalogueManager(configFor(backend.gateway, overrides)));
  await waitFor(() => expect(result.current.loading).toBe(false));
  return { ...backend, result };
}

/** Makes the next list() of this backend wait until the returned function is called. */
function holdNextList({ gateway }: ReturnType<typeof inMemory>) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const { list } = gateway;
  gateway.list = async () => {
    gateway.list = list;
    await held;
    return list();
  };
  return () => release();
}

describe("useCatalogueManager – loading", () => {
  it("is loading from the very first render, then lists the terms", async () => {
    const seen: boolean[] = [];
    const { gateway } = inMemory();
    const { result } = renderHook(() => {
      const manager = useCatalogueManager(configFor(gateway));
      seen.push(manager.loading);
      return manager;
    });

    await waitFor(() => expect(result.current.items).toEqual([PARKING, ELEVATOR]));
    expect(seen[0]).toBe(true);
    expect(result.current.loading).toBe(false);
  });

  it("ends with an empty list when loading fails", async () => {
    const backend = inMemory();
    backend.failNext("list", BROKEN);
    const { result } = await renderManager({}, backend);

    expect(result.current.items).toEqual([]);
  });
});

describe("useCatalogueManager – save", () => {
  it("creates a term, lists it and closes the form", async () => {
    const { result } = await renderManager();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name", "Гараж"));
    await act(() => result.current.submit());

    expect(result.current.items).toEqual([PARKING, ELEVATOR, { id: 3, name: "Гараж", active: true }]);
    expect(result.current).toMatchObject({ form: { mode: "closed" }, draft: { name: "" }, loading: false });
  });

  it("updates the edited term and closes the form", async () => {
    const { result } = await renderManager();
    act(() => result.current.openEditForm(ELEVATOR));
    act(() => result.current.changeField("name", "Лифт"));
    await act(() => result.current.submit());

    expect(result.current.items).toEqual([PARKING, { id: 2, name: "Лифт", active: false }]);
    expect(result.current.form).toEqual({ mode: "closed" });
  });

  it("shows the errors of an invalid draft and stores nothing", async () => {
    const { result, gateway } = await renderManager();
    act(() => result.current.openCreateForm());
    await act(() => result.current.submit());

    expect(result.current.errors).toEqual({ name: "Задължително" });
    expect(result.current.form).toEqual({ mode: "create" });
    expect(await gateway.list()).toEqual([PARKING, ELEVATOR]);
  });

  it("keeps the form and its values when saving fails, and can save again", async () => {
    const { result, failNext } = await renderManager();
    failNext("create", BROKEN);
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name", "Гараж"));
    await act(() => result.current.submit());
    expect(result.current).toMatchObject({ form: { mode: "create" }, draft: { name: "Гараж" }, loading: false });

    await act(() => result.current.submit());
    expect(result.current.items).toHaveLength(3);
  });

  it("quirk: closes the form and keeps the old list when only the reload fails", async () => {
    const { result, gateway, failNext } = await renderManager();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name", "Гараж"));
    failNext("list", BROKEN);
    await act(() => result.current.submit());

    expect(result.current).toMatchObject({ form: { mode: "closed" }, items: [PARKING, ELEVATOR], loading: false });
    expect(await gateway.list()).toHaveLength(3);
  });

  it("is loading during the reload and closes the form only after it", async () => {
    const backend = inMemory();
    const { result } = await renderManager({}, backend);
    const release = holdNextList(backend);
    act(() => result.current.openEditForm(PARKING));
    let saved = Promise.resolve();
    act(() => {
      saved = result.current.submit();
    });
    await waitFor(() => expect(result.current.loading).toBe(true));
    expect(result.current.form).toEqual({ mode: "edit", id: 1 });

    release();
    await act(() => saved);
    expect(result.current).toMatchObject({ loading: false, form: { mode: "closed" } });
  });

  it("closing the form throws the draft away", async () => {
    const { result } = await renderManager();
    act(() => result.current.openEditForm(PARKING));
    act(() => result.current.closeForm());

    expect(result.current).toMatchObject({ form: { mode: "closed" }, draft: { name: "" } });
  });
});

describe("useCatalogueManager – activation", () => {
  it("switches a term and reloads the list", async () => {
    const { result } = await renderManager();
    await act(() => result.current.toggleActive(PARKING));

    expect(result.current.items).toEqual([{ ...PARKING, active: false }, ELEVATOR]);
  });

  it("does not reload the list when the change fails", async () => {
    const { result, gateway, failNext } = await renderManager();
    await gateway.update(ELEVATOR.id, { name: "Променен от друг" });
    failNext("update", BROKEN);
    await act(() => result.current.toggleActive(PARKING));

    expect(result.current.items).toEqual([PARKING, ELEVATOR]);
  });

  it("does nothing for terms without an active switch", async () => {
    const { result, gateway } = await renderManager({ toggleActive: undefined });
    await act(() => result.current.toggleActive(PARKING));

    expect(await gateway.list()).toEqual([PARKING, ELEVATOR]);
  });
});

describe("useCatalogueManager – delete", () => {
  it("asks first; cancelling keeps the term", async () => {
    const { result, gateway } = await renderManager();
    act(() => result.current.requestDelete(PARKING));
    expect(result.current.deleteTarget).toEqual(PARKING);

    act(() => result.current.cancelDelete());
    expect(result.current.deleteTarget).toBeNull();
    expect(await gateway.list()).toHaveLength(2);
  });

  it("closes the dialog before the term is deleted, then reloads the list", async () => {
    const { result } = await renderManager();
    act(() => result.current.requestDelete(PARKING));
    let deleted = Promise.resolve();
    act(() => {
      deleted = result.current.confirmDelete();
    });
    expect(result.current).toMatchObject({ deleteTarget: null, items: [PARKING, ELEVATOR] });

    await act(() => deleted);
    expect(result.current.items).toEqual([ELEVATOR]);
  });

  it("keeps a term in use, without reloading the list", async () => {
    const { result, gateway } = await renderManager({}, inMemory([PARKING.id]));
    await gateway.update(ELEVATOR.id, { name: "Променен от друг" });
    act(() => result.current.requestDelete(PARKING));
    await act(() => result.current.confirmDelete());

    expect(result.current).toMatchObject({ deleteTarget: null, items: [PARKING, ELEVATOR], loading: false });
  });

  it("does nothing when no term was chosen", async () => {
    const { result } = await renderManager();
    await act(() => result.current.confirmDelete());

    expect(result.current.items).toEqual([PARKING, ELEVATOR]);
  });
});
