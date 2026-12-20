import { createClient } from "@supabase/supabase-js";
import { http, HttpResponse } from "msw";
import type { Neighborhood } from "@/modules/catalogue/neighborhoods/domain";
import { server } from "@/test/msw-server";
import type { Database } from "@/types/database.generated";

/**
 * In-memory stand-in for the Supabase tables behind the admin neighborhoods, at the level of Supabase's HTTP API.
 * Tests use the real Supabase client against it, so the queries themselves are tested too.
 */

const TABLES = "http://database.test/rest/v1";

type Operation =
  | "read neighborhoods"
  | "find slug"
  | "insert neighborhood"
  | "update neighborhood"
  | "delete neighborhood"
  | "read listings";

const NO_ROW = { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" };

/** Answers like PostgREST: one object when the client asked for a single row, else a list; only the selected columns. */
function answer(request: Request, rows: object[], status = 200) {
  const select = new URL(request.url).searchParams.get("select") ?? "*";
  const pick = (row: object) =>
    select === "*" ? row : Object.fromEntries(Object.entries(row).filter(([name]) => select.split(",").includes(name)));
  if (!request.headers.get("Accept")?.includes("vnd.pgrst.object")) return HttpResponse.json(rows.map(pick), { status });
  return rows.length === 1 ? HttpResponse.json(pick(rows[0]), { status }) : HttpResponse.json(NO_ROW, { status: 406 });
}

/** The value of an "equals" filter on a column, or null without one. */
const filterOn = (request: Request, column: string) =>
  new URL(request.url).searchParams.get(column)?.replace("eq.", "") ?? null;

export function installNeighborhoodsDatabase(seed: Neighborhood[], options: { usedIds?: number[] } = {}) {
  let rows = seed.map((row) => ({ ...row }));
  let nextId = Math.max(0, ...rows.map((row) => row.id)) + 1;
  const failures = new Set<Operation>();

  const failIfScheduled = (operation: Operation) =>
    failures.delete(operation) ? HttpResponse.json({ code: "XX000", message: "db down" }, { status: 500 }) : null;
  const matching = (request: Request) => {
    const id = filterOn(request, "id");
    const slug = filterOn(request, "slug");
    return rows.filter((row) => (id === null || String(row.id) === id) && (slug === null || row.slug === slug));
  };

  server.use(
    http.get(`${TABLES}/neighborhoods`, ({ request }) => {
      const operation = filterOn(request, "slug") === null ? "read neighborhoods" : "find slug";
      const found = matching(request);
      if (new URL(request.url).searchParams.get("order") === "name_bg.asc") {
        found.sort((a, b) => a.name_bg.localeCompare(b.name_bg, "bg"));
      }
      return failIfScheduled(operation) ?? answer(request, found);
    }),
    http.post(`${TABLES}/neighborhoods`, async ({ request }) => {
      const failed = failIfScheduled("insert neighborhood");
      if (failed) return failed;
      const row = { id: nextId++, ...((await request.json()) as Omit<Neighborhood, "id">) };
      rows.push(row);
      return answer(request, [row], 201);
    }),
    http.patch(`${TABLES}/neighborhoods`, async ({ request }) => {
      const failed = failIfScheduled("update neighborhood");
      if (failed) return failed;
      const changed = matching(request);
      const changes = (await request.json()) as object;
      changed.forEach((row) => Object.assign(row, changes));
      return answer(request, changed);
    }),
    http.delete(`${TABLES}/neighborhoods`, ({ request }) => {
      const failed = failIfScheduled("delete neighborhood");
      if (failed) return failed;
      const deleted = matching(request);
      rows = rows.filter((row) => !deleted.includes(row));
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(`${TABLES}/properties`, ({ request }) => {
      const neighborhoodId = filterOn(request, "neighborhood_id");
      const listings = (options.usedIds ?? []).filter((id) => String(id) === neighborhoodId).map(() => ({ id: 70 }));
      return failIfScheduled("read listings") ?? answer(request, listings);
    })
  );

  return {
    client: createClient<Database>("http://database.test", "anon-key", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }),
    /** Current neighborhoods, in the order they were added. */
    all: (): Neighborhood[] => rows,
    /** The next query of this kind fails. */
    failNext: (operation: Operation) => failures.add(operation),
  };
}
