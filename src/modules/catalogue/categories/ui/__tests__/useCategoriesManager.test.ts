import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import type { Category, CategoryDraft } from "@/modules/catalogue/categories/domain";
import { createInMemoryGateway } from "@/modules/catalogue/shared/adapters/in-memory";
import { category } from "@/test/fakes/categories-backend";
import { useCategoriesManager } from "../useCategoriesManager";

const HOUSES = category({ id: 1, name_bg: "Къщи", slug: "kashti", sort_order: 1 });
const PLOTS = category({ id: 2, name_bg: "Парцели", slug: "partseli", sort_order: 2 });

function inMemory() {
  return createInMemoryGateway<Category, CategoryDraft, Partial<CategoryDraft>>({
    seed: [HOUSES, PLOTS],
    messages: { notFound: "Няма такава", inUse: "Използва се" },
    toTerm: (id, body) => ({ ...body, id, sort_order: 0, created_at: "2026-06-01T00:00:00Z" }),
    applyUpdate: (term, body) => ({ ...term, ...body }),
  });
}

async function renderCategories() {
  const { gateway } = inMemory();
  const { result } = renderHook(() => useCategoriesManager(gateway), { wrapper: AdminToastProvider });
  await waitFor(() => expect(result.current.loading).toBe(false));
  return { gateway, result };
}

describe("useCategoriesManager", () => {
  it("is loading from the very first render, then lists the categories in server order", async () => {
    const seen: boolean[] = [];
    const { gateway } = inMemory();
    const { result } = renderHook(() => {
      const manager = useCategoriesManager(gateway);
      seen.push(manager.loading);
      return manager;
    }, { wrapper: AdminToastProvider });

    await waitFor(() => expect(result.current.items).toEqual([HOUSES, PLOTS]));
    expect(seen[0]).toBe(true);
  });

  it("fills in the slug while the Bulgarian name is typed", async () => {
    const { result } = await renderCategories();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_bg", "Studio 24"));

    expect(result.current.draft).toEqual({
      name_bg: "Studio 24",
      name_en: "",
      slug: "studio-24",
      icon: "",
      is_active: true,
    });
  });

  it("keeps a slug typed by hand when another field changes", async () => {
    const { result } = await renderCategories();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_bg", "Гаражи"));
    act(() => result.current.changeField("slug", "garazhi"));
    act(() => result.current.changeField("name_en", "Garages"));

    expect(result.current.draft).toMatchObject({ name_bg: "Гаражи", name_en: "Garages", slug: "garazhi" });
  });

  it("keeps a slug typed by hand when the name changes again", async () => {
    const { result } = await renderCategories();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_bg", "Гаражи"));
    act(() => result.current.changeField("slug", "moi-garazhi"));
    act(() => result.current.changeField("name_bg", "Гаражи 2"));

    expect(result.current.draft.slug).toBe("moi-garazhi");
  });

  it("renaming a category keeps its stored slug", async () => {
    const { gateway, result } = await renderCategories();
    act(() => result.current.openEditForm(HOUSES));
    act(() => result.current.changeField("name_bg", "Houses"));
    await act(() => result.current.submit());

    expect(await gateway.list()).toMatchObject([{ id: 1, name_bg: "Houses", slug: "kashti" }, PLOTS]);
  });

  it("refuses a category without a name and slug", async () => {
    const { gateway, result } = await renderCategories();
    act(() => result.current.openCreateForm());
    await act(() => result.current.submit());

    expect(result.current.errors).toEqual({
      name_bg: "Българското име е задължително",
      slug: "Slug е задължителен",
    });
    expect(await gateway.list()).toEqual([HOUSES, PLOTS]);
  });

  it("stores a new category as it was entered", async () => {
    const { gateway, result } = await renderCategories();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_bg", "Loft"));
    act(() => result.current.changeField("icon", "home"));
    await act(() => result.current.submit());

    expect((await gateway.list())[2]).toMatchObject({ id: 3, name_bg: "Loft", slug: "loft", icon: "home", is_active: true });
  });

  it("switches a category between active and inactive and changes nothing else", async () => {
    const { gateway, result } = await renderCategories();
    await act(() => result.current.toggleActive(HOUSES));

    expect(await gateway.list()).toEqual([{ ...HOUSES, is_active: false }, PLOTS]);
  });
});
