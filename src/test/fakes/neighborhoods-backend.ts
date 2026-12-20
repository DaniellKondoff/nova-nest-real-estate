import { http, HttpResponse } from "msw";
import { z } from "zod";
import { server } from "../msw-server";

/**
 * In-memory stand-in for /api/admin/neighborhoods that behaves like the real route handlers
 * (src/app/api/admin/neighborhoods). Tests talk to the UI and then inspect this backend's state,
 * so they don't depend on how the component calls the API.
 */

export type StoredNeighborhood = {
  id: number;
  name_bg: string;
  name_en: string | null;
  slug: string;
  description: string | null;
  center_lat: number | null;
  center_lng: number | null;
  amenities: unknown;
  transport_info: unknown;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
};

type Method = "GET" | "POST" | "PUT" | "DELETE";

const URL_ALL = "*/api/admin/neighborhoods";
const URL_ONE = "*/api/admin/neighborhoods/:id";

const NAME = z
  .string()
  .min(1, "Българското име е задължително")
  .max(100, "Българското име не може да бъде повече от 100 символа");
const SLUG = z
  .string()
  .min(1, "Slug е задължителен")
  .regex(/^[a-z0-9-]+$/, "Slug може да съдържа само малки букви, цифри и тирета");

const DETAILS = {
  name_en: z.string().optional(),
  description: z.string().optional(),
  center_lat: z.number().optional(),
  center_lng: z.number().optional(),
  amenities: z.any().optional(),
  transport_info: z.any().optional(),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
  seo_keywords: z.string().optional(),
};
const DETAIL_FIELDS = Object.keys(DETAILS) as (keyof typeof DETAILS)[];

const bothCoordinatesOrNone = (body: { center_lat?: number; center_lng?: number }) =>
  (body.center_lat !== undefined) === (body.center_lng !== undefined);
const ONE_COORDINATE = {
  message: "Ако е предоставена една координата, трябва да бъдат предоставени и двете",
  path: ["center_lat", "center_lng"],
};

const CreateBody = z.object({ name_bg: NAME, slug: SLUG, ...DETAILS }).refine(bothCoordinatesOrNone, ONE_COORDINATE);
const UpdateBody = z
  .object({ name_bg: NAME.optional(), slug: SLUG.optional(), ...DETAILS })
  .refine(bothCoordinatesOrNone, ONE_COORDINATE);

const INVALID_ID = "Невалиден ID на квартал";
const NOT_FOUND = "Кварталът не е намерен";
const SLUG_TAKEN = "Квартал с този slug вече съществува";
const IN_USE = "Не можете да изтриете квартал, който има свързани имоти";
const SERVER_ERRORS: Record<Method, string> = {
  GET: "Грешка при зареждане на квартали",
  POST: "Грешка при създаване на квартал",
  PUT: "Грешка при обновяване на квартал",
  DELETE: "Грешка при изтриване на квартал",
};

export function installNeighborhoodsBackend(
  seed: StoredNeighborhood[] = [],
  options: { usedIds?: number[] } = {}
) {
  let rows: StoredNeighborhood[] = seed.map((n) => ({ ...n }));
  let nextId = Math.max(0, ...rows.map((n) => n.id)) + 1;
  const usedIds = new Set(options.usedIds ?? []);
  const failures = new Map<Method, number>();
  let listHold = Promise.resolve();
  let refusalSeen = () => {};

  const failure = (error: string, status: number, details?: z.ZodIssue[]) => {
    refusalSeen();
    return HttpResponse.json({ error, details }, { status });
  };
  const invalid = (error: z.ZodError) => failure("Невалидни данни", 400, error.issues);

  const failIfScheduled = (method: Method) => {
    const status = failures.get(method);
    if (status === undefined) return null;
    failures.delete(method);
    return failure(SERVER_ERRORS[method], status);
  };

  const sorted = () => [...rows].sort((a, b) => a.name_bg.localeCompare(b.name_bg, "bg"));

  const slugTaken = (slug: string | undefined, exceptId?: number) =>
    rows.some((n) => n.slug === slug && n.id !== exceptId);

  server.use(
    http.get(URL_ALL, async () => {
      await listHold;
      return failIfScheduled("GET") ?? HttpResponse.json({ neighborhoods: sorted() });
    }),

    http.post(URL_ALL, async ({ request }) => {
      const failed = failIfScheduled("POST");
      if (failed) return failed;
      const body = CreateBody.safeParse(await request.json());
      if (!body.success) return invalid(body.error);
      const { name_bg, slug, ...details } = body.data;
      if (slugTaken(slug)) return failure(SLUG_TAKEN, 400);
      // Like the route, any falsy detail becomes null: "" and also a coordinate of 0.
      const created = neighborhood({ id: nextId++, name_bg, slug });
      for (const field of DETAIL_FIELDS) Object.assign(created, { [field]: details[field] || null });
      rows.push(created);
      return HttpResponse.json({ neighborhood: created }, { status: 201 });
    }),

    http.put(URL_ONE, async ({ params, request }) => {
      const failed = failIfScheduled("PUT");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (isNaN(id)) return failure(INVALID_ID, 400);
      const body = UpdateBody.safeParse(await request.json());
      if (!body.success) return invalid(body.error);
      const existing = rows.find((n) => n.id === id);
      if (!existing) return failure(NOT_FOUND, 404);
      const { name_bg, slug, ...details } = body.data;
      if (slugTaken(slug, id)) return failure(SLUG_TAKEN, 400);
      if (name_bg !== undefined) existing.name_bg = name_bg;
      if (slug !== undefined) existing.slug = slug;
      for (const field of DETAIL_FIELDS) {
        if (details[field] !== undefined) Object.assign(existing, { [field]: details[field] || null });
      }
      return HttpResponse.json({ neighborhood: existing });
    }),

    http.delete(URL_ONE, ({ params }) => {
      const failed = failIfScheduled("DELETE");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (isNaN(id)) return failure(INVALID_ID, 400);
      if (!rows.some((n) => n.id === id)) return failure(NOT_FOUND, 404);
      if (usedIds.has(id)) return failure(IN_USE, 400);
      rows = rows.filter((n) => n.id !== id);
      return HttpResponse.json({ message: "Кварталът е изтрит успешно" });
    })
  );

  return {
    /** Current stored state, in the order the real API would return it. */
    all: () => sorted(),
    find: (name_bg: string) => rows.find((n) => n.name_bg === name_bg),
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
    /** Resolves when the backend next answers with an error, so a test can look at the screen after it. */
    nextRefusal: () =>
      new Promise<void>((resolve) => {
        refusalSeen = resolve;
      }),
  };
}

export const neighborhood = (
  overrides: Partial<StoredNeighborhood> & Pick<StoredNeighborhood, "id" | "name_bg" | "slug">
): StoredNeighborhood => ({
  name_en: null,
  description: null,
  center_lat: null,
  center_lng: null,
  amenities: null,
  transport_info: null,
  seo_title: null,
  seo_description: null,
  seo_keywords: null,
  ...overrides,
});
