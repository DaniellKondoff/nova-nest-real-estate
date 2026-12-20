import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import type { Feature, FeatureDraft } from "@/modules/catalogue/features/domain";
import { createInMemoryGateway } from "@/modules/catalogue/shared/adapters/in-memory";
import { feature } from "@/test/fakes/features-backend";
import { useFeaturesManager } from "../useFeaturesManager";

const PARKING = feature({ id: 1, name_bg: "Паркинг", category: "exterior", sort_order: 1 });
const ELEVATOR = feature({ id: 2, name_bg: "Асансьор", category: "building", sort_order: 2 });

async function renderFeatures() {
  const { gateway } = createInMemoryGateway<Feature, FeatureDraft, Partial<FeatureDraft>>({
    seed: [PARKING, ELEVATOR],
    messages: { notFound: "Няма такава", inUse: "Използва се" },
    toTerm: (id, body) => ({ ...body, id, created_at: "2026-06-01T00:00:00Z" }),
    applyUpdate: (term, body) => ({ ...term, ...body }),
  });
  const { result } = renderHook(() => useFeaturesManager(gateway), { wrapper: AdminToastProvider });
  await waitFor(() => expect(result.current.loading).toBe(false));
  const names = () => result.current.list.items.map((item) => item.name_bg);
  return { gateway, result, names };
}

describe("useFeaturesManager", () => {
  it("lists all features by sort order at first", async () => {
    const { result, names } = await renderFeatures();

    expect(names()).toEqual(["Паркинг", "Асансьор"]);
    expect(result.current.isDefaultQuery).toBe(true);
  });

  it("changes one part of the query and keeps the rest, until it is reset", async () => {
    const { result, names } = await renderFeatures();
    act(() => result.current.changeQuery({ sortBy: "name_bg" }));
    expect(names()).toEqual(["Асансьор", "Паркинг"]);

    act(() => result.current.changeQuery({ direction: "desc" }));
    expect(names()).toEqual(["Паркинг", "Асансьор"]);
    expect(result.current.query).toEqual({ category: "all", sortBy: "name_bg", direction: "desc" });
    expect(result.current.isDefaultQuery).toBe(false);

    act(() => result.current.resetQuery());
    expect(result.current.query).toEqual({ category: "all", sortBy: "sort_order", direction: "asc" });
  });

  it("filters the list but still counts every feature", async () => {
    const { result, names } = await renderFeatures();
    act(() => result.current.changeQuery({ category: "building" }));

    expect(names()).toEqual(["Асансьор"]);
    expect(result.current.list.countByCategory).toMatchObject({ exterior: 1, building: 1 });
    expect(result.current.items).toHaveLength(2);
  });

  it("refuses a feature without a Bulgarian name", async () => {
    const { result } = await renderFeatures();
    act(() => result.current.openCreateForm());
    await act(() => result.current.submit());

    expect(result.current.errors).toEqual({ name_bg: "Българското име е задължително" });
  });

  it("stores what was entered in the form", async () => {
    const { gateway, result } = await renderFeatures();
    act(() => result.current.openEditForm(PARKING));
    act(() => result.current.changeField("name_bg", "Гараж"));
    await act(() => result.current.submit());
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_bg", "Мазе"));
    await act(() => result.current.submit());

    expect(await gateway.list()).toMatchObject([
      { id: 1, name_bg: "Гараж", category: "exterior" },
      { id: 2, name_bg: "Асансьор" },
      { id: 3, name_bg: "Мазе", category: "interior", is_active: true },
    ]);
  });

  it("switches a feature between active and inactive", async () => {
    const { gateway, result } = await renderFeatures();
    await act(() => result.current.toggleActive(PARKING));

    expect(await gateway.list()).toEqual([{ ...PARKING, is_active: false }, ELEVATOR]);
  });
});
