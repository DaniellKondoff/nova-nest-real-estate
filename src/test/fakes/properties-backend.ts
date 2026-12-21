import { http, HttpResponse } from "msw";
import { z } from "zod";
import type { Tables } from "@/types/database.generated";
import { server } from "../msw-server";

/**
 * In-memory stand-in for what the property form talks to: the admin property routes
 * (src/app/api/admin/properties), their photo route and the Supabase Storage bucket. It behaves like the
 * real handlers: their checks, messages, status codes and odd parts. Tests talk to the form and then
 * inspect this backend's state, so they don't depend on how the form makes its calls.
 */

export type StoredProperty = Tables<"properties">;
export type StoredPhoto = Tables<"property_images">;

/** What the form can ask for, in the words of an admin. */
type Operation = "create" | "update" | "delete" | "upload" | "addPhotos" | "removePhotos";

const ROUTES = {
  create: "*/api/admin/properties",
  update: "*/api/admin/properties/:id",
  photos: "*/api/admin/properties/:id/images",
  upload: "http://database.test/storage/v1/object/property-images/*",
};

/** What the real routes answer when the database or Storage fails. */
const FAILURES: Record<Operation, string> = {
  create: "Грешка при създаване на имот",
  update: "Грешка при обновяване на имот",
  delete: "Грешка при изтриване на имот",
  upload: "storage down",
  addPhotos: "Грешка при запазване на снимките",
  removePhotos: "Грешка при изтриване на снимките",
};

const PUBLIC_FILES = "http://database.test/storage/v1/object/public/property-images/";

const optional = (min: number, max: number) => z.number().int().min(min).max(max).nullish();
const required = (message: string) => z.number({ message }).int().positive();

/** What the API accepts. */
const SaveBody = z.object({
  title_bg: z.string().min(3).max(200),
  title_en: z.string().max(200).nullish(),
  description_bg: z.string().min(20).max(5000),
  description_en: z.string().max(5000).nullish(),
  address_bg: z.string().min(3),
  price_eur: z.number({ message: "Въведете цена" }).min(1),
  price_bgn: z.number().nullish(),
  operation_type: z.enum(["sale", "rent"]),
  status: z.enum(["available", "under_offer", "sold", "rented", "archived"]),
  category_id: required("Изберете тип имот"),
  neighborhood_id: required("Изберете квартал"),
  area_sqm: z.number().min(0).nullish(),
  rooms: optional(1, 20),
  bedrooms: optional(0, 10),
  bathrooms: optional(0, 10),
  floor: optional(-5, 100),
  total_floors: optional(1, 100),
  year_built: optional(1800, new Date().getFullYear()),
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  features: z.array(z.number().int().positive()).optional(),
});

const failure = (error: string, status: number) => HttpResponse.json({ error }, { status });
const invalid = (issues: { path: PropertyKey[]; message: string }[]) =>
  HttpResponse.json({ error: "Невалидни данни", details: issues }, { status: 400 });

interface Seed {
  properties?: StoredProperty[];
  photos?: StoredPhoto[];
  /** Feature ids per property id. */
  features?: Record<number, number[]>;
}

export function installPropertiesBackend(seed: Seed = {}) {
  let properties = (seed.properties ?? []).map((row) => ({ ...row }));
  let photos = (seed.photos ?? []).map((row) => ({ ...row }));
  const links = new Map(Object.entries(seed.features ?? {}).map(([id, featureIds]) => [Number(id), [...featureIds]]));
  const files = new Set(photos.map((row) => row.url.replace(PUBLIC_FILES, "")));
  const operations: Operation[] = [];
  const failures = new Map<Operation, { status: number; error: string | null }>();
  const refusals = new Map<Operation, [field: string, message: string][]>();
  let nextId = Math.max(0, ...properties.map((row) => row.id)) + 1;
  let nextPhotoId = Math.max(0, ...photos.map((row) => row.id)) + 1;

  const inOrder = (propertyId: number) =>
    photos.filter((row) => row.property_id === propertyId).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

  /** Records the request, and answers it with the failure planned for it, if any. */
  const begin = (operation: Operation) => {
    operations.push(operation);
    const refusal = refusals.get(operation);
    if (refusal) {
      refusals.delete(operation);
      return invalid(refusal.map(([field, message]) => ({ path: [field], message })));
    }
    const planned = failures.get(operation);
    if (!planned) return null;
    failures.delete(operation);
    if (planned.status === 0) return HttpResponse.error();
    return planned.error === null
      ? HttpResponse.json({}, { status: planned.status })
      : failure(planned.error, planned.status);
  };

  /** The columns the routes write, and the features apart. */
  function split({ features, ...data }: z.infer<typeof SaveBody>) {
    const columns = {
      ...data,
      title_en: data.title_en || null,
      description_en: data.description_en || null,
      total_floors: data.total_floors ?? null,
    };
    return { columns, features };
  }

  server.use(
    http.post(ROUTES.create, async ({ request }) => {
      const failed = begin("create");
      if (failed) return failed;
      const body = SaveBody.safeParse(await request.json());
      if (!body.success) return invalid(body.error.issues);
      const { columns, features = [] } = split(body.data);
      const row = property({ ...columns, id: nextId++ });
      properties.push(row);
      links.set(row.id, features);
      return HttpResponse.json({ property: row }, { status: 201 });
    }),

    http.put(ROUTES.update, async ({ params, request }) => {
      const failed = begin("update");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (isNaN(id)) return failure("Невалиден ID на имот", 400);
      const body = SaveBody.safeParse(await request.json());
      if (!body.success) return invalid(body.error.issues);
      const row = properties.find((stored) => stored.id === id);
      if (!row) return failure(FAILURES.update, 500);
      const { columns, features } = split(body.data);
      Object.assign(row, columns);
      if (features) links.set(id, features);
      return HttpResponse.json({ property: row });
    }),

    http.delete(ROUTES.update, ({ params }) => {
      const failed = begin("delete");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (!properties.some((row) => row.id === id)) return failure("Имотът не е намерен", 404);
      properties = properties.filter((row) => row.id !== id);
      for (const row of photos.filter((stored) => stored.property_id === id)) files.delete(row.url.replace(PUBLIC_FILES, ""));
      photos = photos.filter((row) => row.property_id !== id);
      links.delete(id);
      return HttpResponse.json({ message: "Имотът е изтрит успешно" });
    }),

    http.post(ROUTES.photos, async ({ params, request }) => {
      const failed = begin("addPhotos");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (isNaN(id)) return failure("Невалиден ID на имот", 400);
      const { images } = (await request.json()) as { images?: Partial<StoredPhoto>[] };
      if (!Array.isArray(images) || images.length === 0) return failure("Моля предоставете снимки", 400);
      if (!properties.some((row) => row.id === id)) return failure("Имотът не е намерен", 404);
      const added = images.map((image) =>
        photo({
          id: nextPhotoId++,
          property_id: id,
          url: image.url!,
          alt_text_bg: image.alt_text_bg || null,
          is_primary: image.is_primary || false,
          sort_order: image.sort_order || 0,
        })
      );
      photos.push(...added);
      return HttpResponse.json({ images: added }, { status: 201 });
    }),

    http.delete(ROUTES.photos, async ({ params, request }) => {
      const failed = begin("removePhotos");
      if (failed) return failed;
      const propertyId = parseInt(String(params.id));
      const { imageIds } = (await request.json()) as { imageIds?: number[] };
      if (!Array.isArray(imageIds) || imageIds.length === 0) {
        return failure("Моля предоставете ID на снимки за изтриване", 400);
      }
      const removed = photos.filter((row) => row.property_id === propertyId && imageIds.includes(row.id));
      photos = photos.filter((row) => !removed.includes(row));
      for (const row of removed) files.delete(row.url.replace(PUBLIC_FILES, ""));
      const [first, ...others] = inOrder(propertyId);
      if (first && ![first, ...others].some((row) => row.is_primary)) first.is_primary = true;
      return HttpResponse.json({ success: true });
    }),

    http.post(ROUTES.upload, ({ request }) => {
      const failed = begin("upload");
      if (failed) return failed;
      const path = decodeURIComponent(new URL(request.url).pathname.split("/property-images/")[1]);
      files.add(path);
      return HttpResponse.json({ Key: `property-images/${path}`, Id: path });
    })
  );

  return {
    /** The stored properties, oldest first. */
    properties: () => properties,
    /** The photo rows of a property, in display order. */
    photosOf: inOrder,
    featureIdsOf: (propertyId: number) => links.get(propertyId) ?? [],
    /** Whether the file behind a photo's address is in Storage. */
    hasFile: (url: string) => url.startsWith(PUBLIC_FILES) && files.has(url.replace(PUBLIC_FILES, "")),
    /** How many files Storage holds. */
    fileCount: () => files.size,
    /** Everything the backend was asked to do, in order. */
    operations: () => [...operations],
    /**
     * The next request of this kind fails. With error null the answer has no message, as from a broken proxy;
     * status 0 means there is no connection.
     */
    failNext: (operation: Operation, status = 500, error: string | null = FAILURES[operation]) =>
      failures.set(operation, { status, error }),
    /** The server finds these problems in the next request of this kind. */
    refuseNext: (operation: "create" | "update", problems: [field: string, message: string][]) =>
      refusals.set(operation, problems),
  };
}

export function property(overrides: Partial<StoredProperty> & Pick<StoredProperty, "id">): StoredProperty {
  return {
    title_bg: "Тристаен апартамент",
    title_en: null,
    description_bg: "Просторен апартамент до парка.",
    description_en: null,
    address_bg: "ул. Цар Симеон Велики 15",
    price_eur: 95000,
    price_bgn: null,
    operation_type: "sale",
    status: "available",
    category_id: 1,
    neighborhood_id: 1,
    area_sqm: null,
    rooms: null,
    bedrooms: null,
    bathrooms: null,
    floor: null,
    total_floors: null,
    year_built: null,
    latitude: null,
    longitude: null,
    amenities: null,
    features: null,
    is_featured: false,
    is_new: false,
    last_viewed_at: null,
    og_image: null,
    search_vector: null,
    seo_description: null,
    seo_keywords: null,
    seo_title: null,
    slug: null,
    view_count: 0,
    created_by: "00000000-0000-0000-0000-000000000001",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

export function photo(overrides: Partial<StoredPhoto> & Pick<StoredPhoto, "id">): StoredPhoto {
  return {
    property_id: 1,
    url: `${PUBLIC_FILES}1/photo-${overrides.id}.jpg`,
    alt_text_bg: null,
    alt_text_en: null,
    is_primary: false,
    sort_order: 0,
    file_size: null,
    filename: null,
    height: null,
    width: null,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

/** The lists the create and edit pages load for the form. Features come in an order that splits their groups. */
export const CATEGORIES: Tables<"property_categories">[] = [
  { id: 1, name_bg: "Апартамент", slug: "apartament" },
  { id: 2, name_bg: "Парцел", slug: "parcel" },
  { id: 3, name_bg: "Парцели", slug: "parcels" },
  { id: 4, name_bg: "Къща", slug: "kshta" },
].map((row, index) => ({
  ...row,
  name_en: null,
  description_bg: null,
  icon: null,
  is_active: true,
  sort_order: index,
  created_at: "2026-01-01T00:00:00Z",
}));

export const NEIGHBORHOODS: Tables<"neighborhoods">[] = [
  { id: 1, name_bg: "Лозенец", slug: "lozenets" },
  { id: 2, name_bg: "Опълченски", slug: "opalchenski" },
].map((row) => ({
  ...row,
  name_en: null,
  description: null,
  center_lat: null,
  center_lng: null,
  amenities: null,
  transport_info: null,
  seo_title: null,
  seo_description: null,
  seo_keywords: null,
}));

export const FEATURES: Tables<"property_features">[] = [
  { id: 11, name_bg: "Тухла", category: "buildingType" as const },
  { id: 12, name_bg: "Тераса", category: "exterior" as const },
  { id: 13, name_bg: "Климатик", category: "interior" as const },
  { id: 14, name_bg: "Гараж", category: "exterior" as const },
  { id: 15, name_bg: "До парк", category: "location" as const },
  { id: 16, name_bg: "Асансьор", category: "building" as const },
].map((row, index) => ({
  ...row,
  name_en: null,
  icon: null,
  is_active: true,
  sort_order: index,
  created_at: "2026-01-01T00:00:00Z",
}));
