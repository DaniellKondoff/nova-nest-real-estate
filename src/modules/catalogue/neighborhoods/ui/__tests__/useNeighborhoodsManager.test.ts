import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import type { Neighborhood, NeighborhoodBody } from "@/modules/catalogue/neighborhoods/domain";
import { createInMemoryGateway } from "@/modules/catalogue/shared/adapters/in-memory";
import { neighborhood } from "@/test/fakes/neighborhoods-backend";
import { useNeighborhoodsManager } from "../useNeighborhoodsManager";

const KAZANSKI = neighborhood({
  id: 1,
  name_bg: "Казански",
  name_en: "Kazanski",
  slug: "kazanski",
  description: "Тих квартал",
  center_lat: 42.41,
  center_lng: 25.62,
}) as Neighborhood;
const CENTER = neighborhood({ id: 2, name_bg: "Център", name_en: "Center", slug: "center" }) as Neighborhood;

/** Like the API, an update leaves alone every field that is undefined. */
function inMemory() {
  return createInMemoryGateway<Neighborhood, NeighborhoodBody, Partial<NeighborhoodBody>>({
    seed: [KAZANSKI, CENTER],
    messages: { notFound: "Няма такъв", inUse: "Използва се" },
    toTerm: (id, body) => ({ ...body, id }),
    applyUpdate: (term, body) => ({
      ...term,
      ...Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined)),
    }),
  });
}

async function renderNeighborhoods() {
  const { gateway } = inMemory();
  const { result } = renderHook(() => useNeighborhoodsManager(gateway), { wrapper: AdminToastProvider });
  await waitFor(() => expect(result.current.loading).toBe(false));
  return { gateway, result };
}

describe("useNeighborhoodsManager", () => {
  it("is loading from the very first render, then lists the neighborhoods in server order", async () => {
    const seen: boolean[] = [];
    const { gateway } = inMemory();
    const { result } = renderHook(() => {
      const manager = useNeighborhoodsManager(gateway);
      seen.push(manager.loading);
      return manager;
    }, { wrapper: AdminToastProvider });

    await waitFor(() => expect(result.current.items).toEqual([KAZANSKI, CENTER]));
    expect(seen[0]).toBe(true);
  });

  it("fills in the slug while the English name is typed", async () => {
    const { result } = await renderNeighborhoods();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_en", "Old Town 2"));

    expect(result.current.draft).toEqual({
      name_bg: "",
      name_en: "Old Town 2",
      slug: "old-town-2",
      description: "",
      center_lat: "",
      center_lng: "",
      seo_title: "",
      seo_description: "",
      seo_keywords: "",
    });
  });

  it("keeps a slug typed by hand when another field changes", async () => {
    const { result } = await renderNeighborhoods();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_en", "Old Town"));
    act(() => result.current.changeField("slug", "stariya-grad"));
    act(() => result.current.changeField("name_bg", "Старият град"));

    expect(result.current.draft).toMatchObject({
      name_bg: "Старият град",
      name_en: "Old Town",
      slug: "stariya-grad",
    });
  });

  it("keeps a slug typed by hand when the English name changes again", async () => {
    const { result } = await renderNeighborhoods();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_en", "Old Town"));
    act(() => result.current.changeField("slug", "stariya-grad"));
    act(() => result.current.changeField("name_en", "Old Town 2"));

    expect(result.current.draft.slug).toBe("stariya-grad");
  });

  it("changing the English name of a neighborhood keeps its stored slug", async () => {
    const { gateway, result } = await renderNeighborhoods();
    act(() => result.current.openEditForm(CENTER));
    act(() => result.current.changeField("name_en", "City Center"));
    await act(() => result.current.submit());

    expect((await gateway.list())[1]).toMatchObject({ id: 2, name_en: "City Center", slug: "center" });
  });

  it("a description and coordinates cleared on edit are cleared in storage", async () => {
    const { gateway, result } = await renderNeighborhoods();
    act(() => result.current.openEditForm(KAZANSKI));
    act(() => result.current.changeField("description", ""));
    act(() => result.current.changeField("center_lat", ""));
    act(() => result.current.changeField("center_lng", ""));
    await act(() => result.current.submit());

    expect(result.current.form).toEqual({ mode: "closed" });
    expect((await gateway.list())[0]).toMatchObject({ id: 1, description: "", center_lat: null, center_lng: null });
  });

  it("refuses a neighborhood without names and slug", async () => {
    const { gateway, result } = await renderNeighborhoods();
    act(() => result.current.openCreateForm());
    await act(() => result.current.submit());

    expect(result.current.errors).toEqual({
      name_bg: "Българското име е задължително",
      name_en: "Английското име е задължително",
      slug: "Slug е задължителен",
    });
    expect(await gateway.list()).toEqual([KAZANSKI, CENTER]);
  });

  it("stores a new neighborhood with its coordinates as numbers", async () => {
    const { gateway, result } = await renderNeighborhoods();
    act(() => result.current.openCreateForm());
    act(() => result.current.changeField("name_bg", "Железник"));
    act(() => result.current.changeField("name_en", "Zheleznik"));
    act(() => result.current.changeField("center_lat", "42.4258"));
    act(() => result.current.changeField("center_lng", "25.6345"));
    await act(() => result.current.submit());

    expect((await gateway.list())[2]).toMatchObject({
      id: 3,
      name_bg: "Железник",
      name_en: "Zheleznik",
      slug: "zheleznik",
      center_lat: 42.4258,
      center_lng: 25.6345,
    });
  });
});
