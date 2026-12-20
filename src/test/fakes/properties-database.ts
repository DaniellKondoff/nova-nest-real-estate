import { createClient } from "@supabase/supabase-js";
import { http, HttpResponse } from "msw";
import type { Database, Tables } from "@/types/database.generated";
import { server } from "../msw-server";

/**
 * In-memory stand-in for the Supabase tables behind a listing, at the level of Supabase's HTTP API.
 * Tests use the real Supabase client against it, so the queries themselves are tested too.
 */

const TABLES = "http://database.test/rest/v1";

type TableName = "properties" | "property_property_features" | "property_images";
type Row = Record<string, unknown>;
/** For example "insert property_images". */
type Query = `${"read" | "insert" | "update" | "delete"} ${TableName}`;

const NO_ROW = { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" };

/** Keeps the rows that pass every filter in the address: eq and in are all the module uses. */
function matching(rows: Row[], url: URL): Row[] {
  const filters = [...url.searchParams].filter(([name]) => !["select", "columns", "order", "limit"].includes(name));
  return rows.filter((row) =>
    filters.every(([column, filter]) => {
      const value = String(row[column]);
      const list = /^in\.\((.*)\)$/.exec(filter);
      return list ? list[1].split(",").includes(value) : filter === `eq.${value}`;
    })
  );
}

function sorted(rows: Row[], url: URL): Row[] {
  const columns = url.searchParams.get("order")?.split(",").map((part) => part.replace(".asc", "")) ?? [];
  return [...rows].sort((a, b) => {
    const column = columns.find((name) => a[name] !== b[name]);
    return column ? Number(a[column]) - Number(b[column]) : 0;
  });
}

/** Answers like PostgREST: only the selected columns, one object when the client asked for a single row, else a list. */
function answer(request: Request, rows: Row[], status = 200) {
  const url = new URL(request.url);
  const wantsRows = request.method === "GET" || request.headers.get("Prefer")?.includes("return=representation");
  if (!wantsRows) return new HttpResponse(null, { status: request.method === "POST" ? 201 : 204 });
  const select = url.searchParams.get("select") ?? "*";
  const pick = (row: Row) =>
    select === "*" ? row : Object.fromEntries(Object.entries(row).filter(([name]) => select.split(",").includes(name)));
  if (!request.headers.get("Accept")?.includes("vnd.pgrst.object")) return HttpResponse.json(rows.map(pick), { status });
  return rows.length === 1 ? HttpResponse.json(pick(rows[0]), { status }) : HttpResponse.json(NO_ROW, { status: 406 });
}

interface Seed {
  properties?: Partial<Tables<"properties">>[];
  features?: Tables<"property_property_features">[];
  photos?: Partial<Tables<"property_images">>[];
}

export function installPropertiesDatabase(seed: Seed = {}) {
  const tables: Record<TableName, Row[]> = {
    properties: (seed.properties ?? []).map((row) => ({ ...row })),
    property_property_features: (seed.features ?? []).map((row) => ({ ...row })),
    property_images: (seed.photos ?? []).map((row) => ({ ...row })),
  };
  const queries: Query[] = [];
  const failures = new Set<Query>();

  const begin = (query: Query) => {
    queries.push(query);
    return failures.delete(query) ? HttpResponse.json({ code: "XX000", message: "db down" }, { status: 500 }) : null;
  };
  /** Ids go on from the highest one; the link table has none. */
  const withId = (table: TableName, row: Row): Row =>
    table === "property_property_features"
      ? row
      : { id: Math.max(0, ...tables[table].map((stored) => Number(stored.id))) + 1, ...row };

  server.use(
    ...(Object.keys(tables) as TableName[]).flatMap((table) => [
      http.get(`${TABLES}/${table}`, ({ request }) => {
        const url = new URL(request.url);
        return begin(`read ${table}`) ?? answer(request, sorted(matching(tables[table], url), url));
      }),
      http.post(`${TABLES}/${table}`, async ({ request }) => {
        const failed = begin(`insert ${table}`);
        if (failed) return failed;
        const body = (await request.json()) as Row | Row[];
        const added: Row[] = [];
        for (const row of Array.isArray(body) ? body : [body]) {
          added.push(withId(table, row));
          tables[table].push(added[added.length - 1]);
        }
        return answer(request, added, 201);
      }),
      http.patch(`${TABLES}/${table}`, async ({ request }) => {
        const failed = begin(`update ${table}`);
        if (failed) return failed;
        const changed = matching(tables[table], new URL(request.url));
        const changes = (await request.json()) as Row;
        changed.forEach((row) => Object.assign(row, changes));
        return answer(request, changed);
      }),
      http.delete(`${TABLES}/${table}`, ({ request }) => {
        const failed = begin(`delete ${table}`);
        if (failed) return failed;
        const deleted = matching(tables[table], new URL(request.url));
        tables[table] = tables[table].filter((row) => !deleted.includes(row));
        return answer(request, deleted);
      }),
    ])
  );

  return {
    client: createClient<Database>("http://database.test", "anon-key", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }),
    /** Current rows of a table, in the order they were added. */
    rows: (table: TableName) => tables[table],
    /** Every query so far, in order. */
    queries: () => [...queries],
    /** The next query of this kind fails. */
    failNext: (query: Query) => failures.add(query),
  };
}
