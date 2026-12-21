import { http, HttpResponse } from "msw";
import type { Tables } from "@/types/database.generated";
import { server } from "../msw-server";
import { photo, property, type StoredPhoto, type StoredProperty } from "./properties-backend";

/**
 * In-memory stand-in for what the admin page "Имоти" talks to: the two Supabase tables it reads in the browser, at
 * the level of Supabase's HTTP API, and the two delete routes (src/app/api/admin/properties), with their messages,
 * status codes and odd parts. The answers to filters and ranges were compared with the real API on 21 Dec 2026.
 */

type Category = Tables<"property_categories">;
type Neighborhood = Tables<"neighborhoods">;
type Row = Record<string, unknown>;
type Operation = "list" | "categories" | "delete" | "bulk";

const TABLES = "http://database.test/rest/v1";
export const LIST_URL = `${TABLES}/properties`;
export const DELETE_URL = "*/api/admin/properties/:id";
export const BULK_DELETE_URL = "*/api/admin/properties/bulk-delete";
const PUBLIC_FILES = "http://database.test/storage/v1/object/public/property-images/";

const FAILURES: Record<Operation, { status: number; body: Row }> = {
  list: { status: 500, body: { code: "XX000", message: "db down" } },
  categories: { status: 500, body: { code: "XX000", message: "db down" } },
  delete: { status: 500, body: { error: "Грешка при изтриване на имот" } },
  bulk: { status: 500, body: { error: "Вътрешна грешка на сървъра" } },
};

// ---------- the part of PostgREST the list uses ----------

/** SQL ILIKE: % (and PostgREST's *) stands for any text, _ for one character, \ takes the next one literally. */
function ilike(pattern: string) {
  const source = [...pattern.matchAll(/\\(.)|([%*])|(_)|([^])/g)]
    .map(([, literal, any, one, plain]) => (any ? "[^]*" : one ? "[^]" : (literal ?? plain).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("");
  return new RegExp(`^${source}$`, "i");
}

/** Reads `(column.operator.value,…)`. Null when PostgREST can't; what follows the closing bracket is ignored, as there. */
function parseOr(text: string): ((row: Row) => boolean) | null {
  const tests: ((row: Row) => boolean)[] = [];
  let rest = text.slice(1);
  for (;;) {
    const condition = /^([a-z_]+)\.(ilike|eq)\.(?:"((?:[^"\\]|\\.)*)"(?=[,)])|([^,)]*))/.exec(rest);
    if (!condition) return null;
    const [whole, column, operator, quoted, plain] = condition;
    const value = quoted === undefined ? plain : quoted.replace(/\\(.)/g, "$1");
    const pattern = ilike(value);
    tests.push((row) => (operator === "eq" ? String(row[column]) === value : pattern.test(String(row[column]))));
    rest = rest.slice(whole.length);
    if (rest[0] === ")") return (row) => tests.some((test) => test(row));
    if (rest[0] !== ",") return null;
    rest = rest.slice(1);
  }
}

/** Splits a select list at its top-level commas: `id,category:property_categories(id,name_bg)`. */
const selectedParts = (select: string) => select.match(/[^,()]+(?:\([^)]*\))?/g) ?? [];

function pick(row: Row, select: string, embed: (table: string, row: Row) => Row | Row[] | null): Row {
  const picked: Row = {};
  for (const part of selectedParts(select)) {
    const embedded = /^(\w+):(\w+)\((.*)\)$/.exec(part);
    if (embedded) {
      const [, alias, table, columns] = embedded;
      const found = embed(table, row);
      const only = (inner: Row) => pick(inner, columns, embed);
      picked[alias] = Array.isArray(found) ? found.map(only) : found && only(found);
    } else if (part === "*") Object.assign(picked, row);
    else if (part in row) picked[part] = row[part];
    else throw new Error(`The fake has no column "${part}"`);
  }
  return picked;
}

const RESERVED = ["select", "order", "offset", "limit", "or"];

function filtered(rows: Row[], url: URL): Row[] | null {
  const or = url.searchParams.get("or");
  const matchesOr = or === null ? () => true : parseOr(or);
  if (!matchesOr) return null;
  const equal = [...url.searchParams].filter(([name]) => !RESERVED.includes(name));
  return rows.filter((row) => matchesOr(row) && equal.every(([name, filter]) => filter === `eq.${row[name]}`));
}

function ordered(rows: Row[], url: URL): Row[] {
  const [column, direction] = (url.searchParams.get("order") ?? "id.asc").split(".");
  const compare = (a: Row, b: Row) => (a[column]! < b[column]! ? -1 : a[column]! > b[column]! ? 1 : 0);
  return [...rows].sort((a, b) => (direction === "desc" ? compare(b, a) : compare(a, b)));
}

// ---------- the backend ----------

export interface ListingsSeed {
  listings?: StoredProperty[];
  photos?: StoredPhoto[];
  categories?: Category[];
}

export function installAdminListingsBackend(seed: ListingsSeed = {}) {
  let listings = [...(seed.listings ?? [])];
  let photos = [...(seed.photos ?? [])];
  const categories = seed.categories ?? CATEGORIES;
  const files = new Set(photos.map((row) => row.url));
  const storageDownFor = new Set<number>();
  const operations: Operation[] = [];
  const failures = new Map<Operation, () => Response>();

  /** Records the request, and answers it with the failure planned for it, if any. */
  const begin = (operation: Operation) => {
    operations.push(operation);
    const planned = failures.get(operation);
    failures.delete(operation);
    return planned?.();
  };

  const embed = (table: string, row: Row): Row | Row[] | null => {
    if (table === "property_images") return photos.filter((stored) => stored.property_id === row.id);
    if (table === "property_categories") return categories.find((stored) => stored.id === row.category_id) ?? null;
    return NEIGHBORHOODS.find((stored) => stored.id === row.neighborhood_id) ?? null;
  };

  /** Files first, then the row, like the routes. False when Storage refuses, and then the listing stays. */
  const remove = (id: number) => {
    if (storageDownFor.has(id)) return false;
    for (const row of photos.filter((stored) => stored.property_id === id)) files.delete(row.url);
    photos = photos.filter((stored) => stored.property_id !== id);
    listings = listings.filter((stored) => stored.id !== id);
    return true;
  };

  const failure = (error: string, status: number, more: Row = {}) => HttpResponse.json({ error, ...more }, { status });

  server.use(
    http.get(LIST_URL, ({ request }) => {
      const failed = begin("list");
      if (failed) return failed;
      const url = new URL(request.url);
      const rows = filtered(listings, url);
      if (!rows) return HttpResponse.json({ code: "PGRST100", message: "failed to parse logic tree" }, { status: 400 });
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? rows.length);
      if (offset > rows.length) {
        const body = { code: "PGRST103", message: "Requested range not satisfiable" };
        return HttpResponse.json(body, { status: 416, headers: { "Content-Range": `*/${rows.length}` } });
      }
      const page = ordered(rows, url).slice(offset, offset + limit);
      const select = url.searchParams.get("select") ?? "*";
      const range = page.length ? `${offset}-${offset + page.length - 1}` : "*";
      const total = request.headers.get("Prefer")?.includes("count=exact") ? rows.length : "*";
      return HttpResponse.json(page.map((row) => pick(row, select, embed)), {
        status: page.length < rows.length ? 206 : 200,
        headers: { "Content-Range": `${range}/${total}` },
      });
    }),

    http.get(`${TABLES}/property_categories`, ({ request }) => {
      const failed = begin("categories");
      if (failed) return failed;
      const url = new URL(request.url);
      const rows = ordered(filtered(categories, url) ?? [], url);
      return HttpResponse.json(rows.map((row) => pick(row, url.searchParams.get("select") ?? "*", embed)));
    }),

    http.post(BULK_DELETE_URL, async ({ request }) => {
      const failed = begin("bulk");
      if (failed) return failed;
      const { propertyIds } = (await request.json()) as { propertyIds?: unknown[] };
      if (!Array.isArray(propertyIds) || !propertyIds.length) return failure("Моля предоставете ID на имоти за изтриване", 400);
      const ids = propertyIds.map((id) => parseInt(String(id))).filter((id) => !isNaN(id));
      if (!ids.length) return failure("Невалидни ID на имоти", 400);
      // An id that isn't there counts as deleted, and a repeated one counts twice.
      const deleted = ids.filter(remove).length;
      const missed = ids.length - deleted;
      if (!deleted) return failure("Грешка при изтриване на имотите", 500, { failed: missed });
      return HttpResponse.json(
        missed
          ? { success: true, deleted, failed: missed, message: `Изтрити ${deleted} от ${ids.length} имота` }
          : { success: true, deleted, message: `Успешно изтрити ${deleted} имота` }
      );
    }),

    http.delete(DELETE_URL, ({ params }) => {
      const failed = begin("delete");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (isNaN(id)) return failure("Невалиден ID на имот", 400);
      if (!listings.some((stored) => stored.id === id)) return failure("Имотът не е намерен", 404);
      if (!remove(id)) return failure("Грешка при изтриване на снимките от хранилището", 500);
      return HttpResponse.json({ message: "Имотът е изтрит успешно" });
    })
  );

  return {
    titles: () => listings.map((row) => row.title_bg),
    photosOf: (id: number) => photos.filter((row) => row.property_id === id),
    hasFile: (url: string) => files.has(url),
    /** Another admin adds a listing meanwhile. */
    add: (row: StoredProperty) => void listings.push(row),
    /** Another admin deletes a listing meanwhile. */
    removeBehindTheScenes: (id: number) => void remove(id),
    /** Everything the backend was asked to do, in order. */
    operations: () => [...operations],
    /** The photo files of these listings can't be deleted, so the listings stay. */
    breakStorageFor: (...ids: number[]) => ids.forEach((id) => storageDownFor.add(id)),
    /** The next request of this kind gets this answer. A string is sent as a web page, as a broken proxy does. */
    failNext: (operation: Operation, answer: { status?: number; body?: Row | string } = {}) =>
      failures.set(operation, () => {
        const { status, body } = { ...FAILURES[operation], ...answer };
        return typeof body === "string" ? HttpResponse.html(body, { status }) : HttpResponse.json(body, { status });
      }),
  };
}

// ---------- seed data ----------

const row = <T extends object>(values: T) => ({
  name_en: null,
  created_at: "2026-01-01T00:00:00Z",
  ...values,
});

/** Stored in another order than sort_order; one is no longer in use. */
export const CATEGORIES: Category[] = [
  { id: 2, name_bg: "Къща", slug: "kshta", sort_order: 2, is_active: true },
  { id: 3, name_bg: "Хотел", slug: "hotel", sort_order: 3, is_active: false },
  { id: 1, name_bg: "Апартамент", slug: "apartament", sort_order: 1, is_active: true },
].map((values) => row({ description_bg: null, icon: null, ...values }));

const NEIGHBORHOODS: Neighborhood[] = [
  { id: 1, name_bg: "Лозенец", slug: "lozenets" },
  { id: 2, name_bg: "Опълченски", slug: "opalchenski" },
].map((values) => ({
  name_en: null,
  description: null,
  center_lat: null,
  center_lng: null,
  amenities: null,
  transport_info: null,
  seo_title: null,
  seo_description: null,
  seo_keywords: null,
  ...values,
}));

/** A stored listing. A higher id means added later, unless `created_at` says otherwise. */
export const listing = (id: number, title: string, values: Partial<StoredProperty> = {}) =>
  property({ id, title_bg: title, created_at: new Date(Date.UTC(2026, 0, 1, 0, id)).toISOString(), ...values });

export const photoOf = (listingId: number, id: number, values: Partial<StoredPhoto> = {}) =>
  photo({ id, property_id: listingId, url: `${PUBLIC_FILES}${listingId}/photo-${id}.jpg`, ...values });

/** `count` listings that show as "Обява 1", "Обява 2"… from top to bottom, stored the other way round. */
export const manyListings = (count: number, values: (position: number) => Partial<StoredProperty> = () => ({})) =>
  Array.from({ length: count }, (_, index) => listing(count - index, `Обява ${index + 1}`, values(index + 1))).reverse();
export const positions = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => `Обява ${from + index}`);
