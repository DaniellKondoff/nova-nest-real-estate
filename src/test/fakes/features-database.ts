import { createClient } from "@supabase/supabase-js";
import { http, HttpResponse } from "msw";
import type { Database } from "@/types/database.generated";
import { server } from "../msw-server";
import type { StoredFeature } from "./features-backend";

/**
 * In-memory stand-in for the Supabase tables behind the admin features, at the level of Supabase's HTTP API.
 * Tests use the real Supabase client against it, so the queries themselves are tested too.
 */

const TABLES = "http://database.test/rest/v1";

type Operation = "read features" | "insert feature" | "update feature" | "delete feature" | "read usage";

const NO_ROW = { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" };

/** Answers like PostgREST: one object when the client asked for a single row, else a list; only the selected columns. */
function answer(request: Request, rows: object[], status = 200) {
  const select = new URL(request.url).searchParams.get("select") ?? "*";
  const pick = (row: object) =>
    select === "*" ? row : Object.fromEntries(Object.entries(row).filter(([name]) => select.split(",").includes(name)));
  if (!request.headers.get("Accept")?.includes("vnd.pgrst.object")) return HttpResponse.json(rows.map(pick), { status });
  return rows.length === 1 ? HttpResponse.json(pick(rows[0]), { status }) : HttpResponse.json(NO_ROW, { status: 406 });
}

const idFilter = (request: Request, column: string) => {
  const filter = new URL(request.url).searchParams.get(column);
  return filter === null ? null : Number(filter.replace("eq.", ""));
};

export function installFeaturesDatabase(seed: StoredFeature[] = [], options: { usedIds?: number[] } = {}) {
  let rows: StoredFeature[] = seed.map((row) => ({ ...row }));
  let nextId = Math.max(0, ...rows.map((row) => row.id)) + 1;
  const failures = new Set<Operation>();

  const failIfScheduled = (operation: Operation) =>
    failures.delete(operation) ? HttpResponse.json({ code: "XX000", message: "db down" }, { status: 500 }) : null;
  const matching = (request: Request) => {
    const id = idFilter(request, "id");
    return rows.filter((row) => id === null || row.id === id);
  };

  server.use(
    http.get(`${TABLES}/property_features`, ({ request }) => {
      const sorted = matching(request);
      const order = new URL(request.url).searchParams.get("order")?.split(",") ?? [];
      for (const column of order.reverse().map((part) => part.replace(".asc", "") as keyof StoredFeature)) {
        sorted.sort((a, b) => (a[column]! < b[column]! ? -1 : a[column]! > b[column]! ? 1 : 0));
      }
      return failIfScheduled("read features") ?? answer(request, sorted);
    }),
    http.post(`${TABLES}/property_features`, async ({ request }) => {
      const failed = failIfScheduled("insert feature");
      if (failed) return failed;
      const row = {
        id: nextId++,
        created_at: "2026-06-01T00:00:00+00:00",
        ...((await request.json()) as object),
      } as StoredFeature;
      rows.push(row);
      return answer(request, [row], 201);
    }),
    http.patch(`${TABLES}/property_features`, async ({ request }) => {
      const failed = failIfScheduled("update feature");
      if (failed) return failed;
      const changed = matching(request);
      const changes = (await request.json()) as object;
      changed.forEach((row) => Object.assign(row, changes));
      return answer(request, changed);
    }),
    http.delete(`${TABLES}/property_features`, ({ request }) => {
      const failed = failIfScheduled("delete feature");
      if (failed) return failed;
      const deleted = matching(request);
      rows = rows.filter((row) => !deleted.includes(row));
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(`${TABLES}/property_property_features`, ({ request }) => {
      const id = idFilter(request, "feature_id");
      const used = (options.usedIds ?? []).filter((usedId) => usedId === id);
      return failIfScheduled("read usage") ?? answer(request, used.map((feature_id) => ({ feature_id, property_id: 70 })));
    })
  );

  return {
    client: createClient<Database>("http://database.test", "anon-key", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }),
    /** Current rows, in the order they were added. */
    all: () => rows,
    /** The next query of this kind fails. */
    failNext: (operation: Operation) => failures.add(operation),
  };
}
