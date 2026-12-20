import { http, HttpResponse } from "msw";
import { AdminPropertySchema } from "@/lib/validations";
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
type Operation = "create" | "update" | "upload" | "addPhotos" | "removePhotos";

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
  upload: "storage down",
  addPhotos: "Грешка при запазване на снимките",
  removePhotos: "Грешка при изтриване на снимките",
};

const PUBLIC_FILES = "http://database.test/storage/v1/object/public/property-images/";

const failure = (error: string, status: number) => HttpResponse.json({ error }, { status });

interface Seed {
  properties?: StoredProperty[];
  photos?: StoredPhoto[];
  /** Feature ids per property id. */
  features?: Record<number, number[]>;
}

export function installPropertiesBackend(seed: Seed = {}) {
  const properties = (seed.properties ?? []).map((row) => ({ ...row }));
  let photos = (seed.photos ?? []).map((row) => ({ ...row }));
  const links = new Map(Object.entries(seed.features ?? {}).map(([id, featureIds]) => [Number(id), [...featureIds]]));
  const files = new Set(photos.map((row) => row.url.replace(PUBLIC_FILES, "")));
  const operations: Operation[] = [];
  const failures = new Map<Operation, { status: number; error: string | null }>();
  let nextId = Math.max(0, ...properties.map((row) => row.id)) + 1;
  let nextPhotoId = Math.max(0, ...photos.map((row) => row.id)) + 1;

  /** Records the request, and answers it with the failure planned for it, if any. */
  const begin = (operation: Operation) => {
    operations.push(operation);
    const planned = failures.get(operation);
    if (!planned) return null;
    failures.delete(operation);
    if (planned.status === 0) return HttpResponse.error();
    return planned.error === null
      ? HttpResponse.json({}, { status: planned.status })
      : failure(planned.error, planned.status);
  };

  /** The columns the routes write. Like them, it reads a few values from the raw body, unchecked. */
  function columnsFrom(body: Record<string, unknown>) {
    const checked = AdminPropertySchema.safeParse(body);
    if (!checked.success) return null;
    return {
      ...checked.data,
      title_en: (body.title_en as string) || null,
      description_en: (body.description_en as string) || null,
      total_floors: (body.total_floors as number) || null,
    };
  }

  server.use(
    http.post(ROUTES.create, async ({ request }) => {
      const failed = begin("create");
      if (failed) return failed;
      const body = (await request.json()) as Record<string, unknown>;
      const columns = columnsFrom(body);
      if (!columns) return failure("Невалидни данни", 400);
      const row = property({ ...columns, id: nextId++ });
      properties.push(row);
      links.set(row.id, Array.isArray(body.features) ? body.features : []);
      return HttpResponse.json({ property: row }, { status: 201 });
    }),

    http.put(ROUTES.update, async ({ params, request }) => {
      const failed = begin("update");
      if (failed) return failed;
      const id = parseInt(String(params.id));
      if (isNaN(id)) return failure("Невалиден ID на имот", 400);
      const body = (await request.json()) as Record<string, unknown>;
      const columns = columnsFrom(body);
      if (!columns) return failure("Невалидни данни", 400);
      const row = properties.find((stored) => stored.id === id);
      if (!row) return failure(FAILURES.update, 500);
      Object.assign(row, columns);
      if (body.features !== undefined) links.set(id, Array.isArray(body.features) ? body.features : []);
      return HttpResponse.json({ property: row });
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

    http.delete(ROUTES.photos, async ({ request }) => {
      const failed = begin("removePhotos");
      if (failed) return failed;
      const { imageIds } = (await request.json()) as { imageIds?: number[] };
      if (!Array.isArray(imageIds) || imageIds.length === 0) {
        return failure("Моля предоставете ID на снимки за изтриване", 400);
      }
      photos = photos.filter((row) => !imageIds.includes(row.id));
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
    photosOf: (propertyId: number) =>
      photos.filter((row) => row.property_id === propertyId).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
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
