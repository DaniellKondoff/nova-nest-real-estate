import { http, HttpResponse } from "msw";
import { z } from "zod";
import { server } from "../msw-server";

/**
 * In-memory stand-in for /api/admin/categories that behaves like the real route handlers
 * (src/app/api/admin/categories) and the table's unique name and slug. Tests talk to the UI and
 * then inspect this backend's state, so they don't depend on how the component calls the API.
 */

export type StoredCategory = {
  id: number;
  name_bg: string;
  name_en: string | null;
  slug: string;
  icon: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};

type Method = "GET" | "POST" | "PUT" | "DELETE";

const URL_ALL = "*/api/admin/categories";
const URL_ONE = "*/api/admin/categories/:id";

const NAME = z
  .string()
  .min(1, "Българското име е задължително")
  .max(50, "Българското име не може да бъде повече от 50 символа");
const SLUG = z
  .string()
  .min(1, "Slug е задължителен")
  .regex(/^[a-z0-9-]+$/, "Slug може да съдържа само малки букви, цифри и тирета");

const CreateBody = z.object({
  name_bg: NAME,
  name_en: z.string().optional(),
  slug: SLUG,
  icon: z.string().optional(),
  is_active: z.boolean().default(true),
});
const UpdateBody = z.object({
  name_bg: NAME.optional(),
  name_en: z.string().optional(),
  slug: SLUG.optional(),
  icon: z.string().optional(),
  is_active: z.boolean().optional(),
});

const failure = (error: string, status: number) => HttpResponse.json({ error }, { status });
const invalid = (error: z.ZodError) =>
  HttpResponse.json({ error: "Невалидни данни", details: error.issues }, { status: 400 });

const INVALID_ID = "Невалиден ID на категория";
const NOT_FOUND = "Категорията не е намерена";
const SLUG_TAKEN = "Категория с този slug вече съществува";

export function installCategoriesBackend(seed: StoredCategory[] = [], options: { usedIds?: number[] } = {}) {
  let rows: StoredCategory[] = seed.map((c) => ({ ...c }));
  let nextId = Math.max(0, ...rows.map((c) => c.id)) + 1;
  let clock = Date.parse("2026-06-01T00:00:00Z");
  const usedIds = new Set(options.usedIds ?? []);
  const failures = new Map<Method, number>();
  let listHold = Promise.resolve();

  const failIfScheduled = (method: Method) => {
    const status = failures.get(method);
    if (status === undefined) return null;
    failures.delete(method);
    return failure("Грешка", status);
  };

  const sorted = () =>
    [...rows].sort((a, b) => a.sort_order - b.sort_order || Date.parse(a.created_at) - Date.parse(b.created_at));

  const isTaken = (field: "slug" | "name_bg", value: string | undefined, exceptId?: number) =>
    rows.some((c) => c[field] === value && c.id !== exceptId);

  server.use(
    http.get(URL_ALL, async () => {
      await listHold;
      return failIfScheduled("GET") ?? HttpResponse.json({ categories: sorted() });
    }),

    http.post(URL_ALL, async ({ request }) => {
      const failed = failIfScheduled("POST");
      if (failed) return failed;
      const body = CreateBody.safeParse(await request.json());
      if (!body.success) return invalid(body.error);
      const { name_bg, name_en, slug, icon, is_active } = body.data;
      if (isTaken("slug", slug)) return failure(SLUG_TAKEN, 400);
      if (isTaken("name_bg", name_bg)) return failure("Грешка при създаване на категория", 500);
      clock += 1000;
      const category: StoredCategory = {
        id: nextId++,
        name_bg,
        name_en: name_en || null,
        slug,
        icon: icon || null,
        is_active,
        sort_order: 0,
        created_at: new Date(clock).toISOString(),
      };
      rows.push(category);
      return HttpResponse.json({ category }, { status: 201 });
    }),

    http.put(URL_ONE, async ({ params, request }) => {
      const failed = failIfScheduled("PUT");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (isNaN(id)) return failure(INVALID_ID, 400);
      const body = UpdateBody.safeParse(await request.json());
      if (!body.success) return invalid(body.error);
      const existing = rows.find((c) => c.id === id);
      if (!existing) return failure(NOT_FOUND, 404);
      const { name_bg, name_en, slug, icon, is_active } = body.data;
      if (isTaken("slug", slug, id)) return failure(SLUG_TAKEN, 400);
      if (isTaken("name_bg", name_bg, id)) return failure("Грешка при обновяване на категория", 500);
      if (name_bg !== undefined) existing.name_bg = name_bg;
      if (name_en !== undefined) existing.name_en = name_en || null;
      if (slug !== undefined) existing.slug = slug;
      if (icon !== undefined) existing.icon = icon || null;
      if (is_active !== undefined) existing.is_active = is_active;
      return HttpResponse.json({ category: existing });
    }),

    http.delete(URL_ONE, ({ params }) => {
      const failed = failIfScheduled("DELETE");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (isNaN(id)) return failure(INVALID_ID, 400);
      if (!rows.some((c) => c.id === id)) return failure(NOT_FOUND, 404);
      if (usedIds.has(id)) return failure("Не можете да изтриете категория, която има свързани имоти", 400);
      rows = rows.filter((c) => c.id !== id);
      return HttpResponse.json({ message: "Категорията е изтрита успешно" });
    })
  );

  return {
    /** Current stored state, in the order the real API would return it. */
    all: () => sorted(),
    find: (name_bg: string) => rows.find((c) => c.name_bg === name_bg),
    /** The next request with this method answers with the given error status. */
    failNext: (method: Method, status = 500) => failures.set(method, status),
    /** Keeps the list from answering, like a slow connection, until the returned function is called. */
    holdList: () => {
      let release = () => {};
      listHold = new Promise<void>((resolve) => {
        release = resolve;
      });
      return release;
    },
  };
}

export const category = (
  overrides: Partial<StoredCategory> & Pick<StoredCategory, "id" | "name_bg" | "slug">
): StoredCategory => ({
  name_en: null,
  icon: null,
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});
