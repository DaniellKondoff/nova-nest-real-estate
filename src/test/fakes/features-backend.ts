import { http, HttpResponse } from "msw";
import { server } from "../msw-server";

/**
 * In-memory stand-in for /api/admin/features that behaves like the real route handlers
 * (src/app/api/admin/features). Tests talk to the UI and then inspect this backend's state,
 * so they don't depend on how the component calls the API.
 */

export type StoredFeature = {
  id: number;
  name_bg: string;
  name_en: string | null;
  category: "interior" | "exterior" | "building" | "location" | "buildingType";
  icon: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};

type Method = "GET" | "POST" | "PUT" | "DELETE";

const URL_ALL = "*/api/admin/features";
const URL_ONE = "*/api/admin/features/:id";

const emptyToNull = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);

export function installFeaturesBackend(seed: StoredFeature[] = [], options: { usedIds?: number[] } = {}) {
  let rows: StoredFeature[] = seed.map((f) => ({ ...f }));
  let nextId = Math.max(0, ...rows.map((f) => f.id)) + 1;
  let clock = Date.parse("2026-06-01T00:00:00Z");
  const usedIds = new Set(options.usedIds ?? []);
  const failures = new Map<Method, number>();

  const failIfScheduled = (method: Method) => {
    const status = failures.get(method);
    if (status === undefined) return null;
    failures.delete(method);
    return HttpResponse.json({ error: "Грешка" }, { status });
  };

  const sorted = () =>
    [...rows].sort((a, b) => a.sort_order - b.sort_order || Date.parse(a.created_at) - Date.parse(b.created_at));

  server.use(
    http.get(URL_ALL, () => failIfScheduled("GET") ?? HttpResponse.json({ features: sorted() })),

    http.post(URL_ALL, async ({ request }) => {
      const failed = failIfScheduled("POST");
      if (failed) return failed;
      const body = (await request.json()) as Record<string, unknown>;
      clock += 1000;
      const feature: StoredFeature = {
        id: nextId++,
        name_bg: String(body.name_bg),
        name_en: emptyToNull(body.name_en),
        category: body.category as StoredFeature["category"],
        icon: emptyToNull(body.icon),
        is_active: body.is_active === undefined ? true : Boolean(body.is_active),
        sort_order: body.sort_order === undefined ? 0 : Number(body.sort_order),
        created_at: new Date(clock).toISOString(),
      };
      rows.push(feature);
      return HttpResponse.json({ feature }, { status: 201 });
    }),

    http.put(URL_ONE, async ({ params, request }) => {
      const failed = failIfScheduled("PUT");
      if (failed) return failed;
      const id = Number(params.id);
      const existing = rows.find((f) => f.id === id);
      if (!existing) return HttpResponse.json({ error: "Характеристиката не е намерена" }, { status: 404 });
      const body = (await request.json()) as Record<string, unknown>;
      const patch: Partial<StoredFeature> = {};
      if (body.name_bg !== undefined) patch.name_bg = String(body.name_bg);
      if (body.name_en !== undefined) patch.name_en = emptyToNull(body.name_en);
      if (body.category !== undefined) patch.category = body.category as StoredFeature["category"];
      if (body.icon !== undefined) patch.icon = emptyToNull(body.icon);
      if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);
      if (body.sort_order !== undefined) patch.sort_order = Number(body.sort_order);
      Object.assign(existing, patch);
      return HttpResponse.json({ feature: existing });
    }),

    http.delete(URL_ONE, ({ params }) => {
      const failed = failIfScheduled("DELETE");
      if (failed) return failed;
      const id = Number(params.id);
      if (!rows.some((f) => f.id === id)) {
        return HttpResponse.json({ error: "Характеристиката не е намерена" }, { status: 404 });
      }
      if (usedIds.has(id)) {
        return HttpResponse.json(
          { error: "Не можете да изтриете характеристика, която се използва в имоти" },
          { status: 400 }
        );
      }
      rows = rows.filter((f) => f.id !== id);
      return HttpResponse.json({ message: "Характеристиката е изтрита успешно" });
    })
  );

  return {
    /** Current stored state, in the order the real API would return it. */
    all: () => sorted(),
    find: (name_bg: string) => rows.find((f) => f.name_bg === name_bg),
    /** The next request with this method answers with the given error status. */
    failNext: (method: Method, status = 500) => failures.set(method, status),
  };
}

export const feature = (overrides: Partial<StoredFeature> & Pick<StoredFeature, "id" | "name_bg">): StoredFeature => ({
  name_en: null,
  category: "interior",
  icon: null,
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});
