import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category } from "@/modules/catalogue/categories/domain";
import { makeCategoryService, parseCategoryId } from "../make-category-service";
import { installCategoriesDatabase } from "./categories-database";

/** What was refreshed since the start of the test. Next's own cache only works inside a running server. */
const refreshed = vi.hoisted(() => [] as string[]);
vi.mock("next/cache", () => ({ revalidateTag: (tag: string) => refreshed.push(tag) }));
vi.mock("@/lib/revalidate", () => ({ revalidatePublicPages: () => refreshed.push("public pages") }));

beforeEach(() => {
  refreshed.length = 0;
});

const APARTMENT: Category = {
  id: 1,
  name_bg: "Апартамент",
  name_en: "Apartment",
  slug: "apartment",
  icon: "building",
  is_active: true,
  sort_order: 2,
  created_at: "2026-01-01T00:00:00+00:00",
};
const HOUSE: Category = {
  ...APARTMENT,
  id: 2,
  name_bg: "Къща",
  slug: "house",
  sort_order: 1,
  created_at: "2026-01-02T00:00:00+00:00",
};
const OFFICE: Category = { ...HOUSE, id: 3, name_bg: "Офис", slug: "office", created_at: "2026-01-01T00:00:00+00:00" };
const SEED = [APARTMENT, HOUSE, OFFICE];
const GARAGE = { name_bg: "Гараж", slug: "garage" };

const SLUG_TAKEN = { kind: "slug-taken", message: "Категория с този slug вече съществува" };
const NOT_FOUND = { kind: "not-found", message: "Категорията не е намерена" };

function setUp(options?: { usedIds?: number[] }) {
  const database = installCategoriesDatabase(SEED, options);
  return { database, service: makeCategoryService(database.client) };
}

const failure = (message: string) => ({
  kind: "unavailable",
  message,
  cause: expect.objectContaining({ message: "db down" }),
});

describe("category service – read", () => {
  it("lists categories by sort order, then by creation date, with exactly the columns of a category", async () => {
    expect(await setUp().service.list()).toEqual([OFFICE, HOUSE, APARTMENT]);
  });

  it("reports a failed list", async () => {
    const { database, service } = setUp();
    database.failNext("read categories");

    await expect(service.list()).rejects.toMatchObject(failure("Грешка при зареждане на категории"));
  });

  it("gets one category, or rejects an unknown one as not-found", async () => {
    const { service } = setUp();

    expect(await service.get(1)).toEqual(APARTMENT);
    await expect(service.get(999)).rejects.toMatchObject(NOT_FOUND);
  });

  it("quirk: reports a failed lookup as not-found", async () => {
    const { database, service } = setUp();
    database.failNext("read categories");

    await expect(service.get(1)).rejects.toMatchObject(NOT_FOUND);
  });
});

describe("category service – create", () => {
  it("stores every field, returns the stored category and refreshes the public pages", async () => {
    const { database, service } = setUp();
    const body = { ...GARAGE, name_en: "Garage", icon: "warehouse", is_active: false };

    const created = await service.create(body);
    expect(created).toEqual({ ...body, id: 4, sort_order: 0, created_at: "2026-06-01T00:00:00+00:00" });
    expect(database.all()).toEqual([...SEED, created]);
    expect(refreshed).toEqual(["categories", "public pages"]);
  });

  it("is active by default, and stores missing or empty optional texts as null", async () => {
    const { service } = setUp();
    const defaults = { name_en: null, icon: null, is_active: true };

    expect(await service.create(GARAGE)).toMatchObject(defaults);
    expect(await service.create({ ...GARAGE, slug: "garage-2", name_en: "", icon: "" })).toMatchObject(defaults);
  });

  it("ignores a sort order in the body", async () => {
    expect(await setUp().service.create({ ...GARAGE, sort_order: 9 })).toMatchObject({ sort_order: 0 });
  });

  it.each([
    ["an empty name", { name_bg: "" }, "name_bg", "Българското име е задължително"],
    [
      "a name over 50 characters",
      { name_bg: "а".repeat(51) },
      "name_bg",
      "Българското име не може да бъде повече от 50 символа",
    ],
    ["a Cyrillic slug", { slug: "гараж" }, "slug", "Slug може да съдържа само малки букви, цифри и тирета"],
  ])("rejects %s with its message", async (_label, change, field, message) => {
    const { database, service } = setUp();

    await expect(service.create({ ...GARAGE, ...change })).rejects.toMatchObject({
      kind: "validation",
      message: "Невалидни данни",
      details: [{ path: [field], message }],
    });
    expect(database.all()).toEqual(SEED);
  });

  it("refuses the slug of another category", async () => {
    const { database, service } = setUp();

    await expect(service.create({ ...GARAGE, slug: "house" })).rejects.toMatchObject(SLUG_TAKEN);
    expect(database.all()).toEqual(SEED);
    expect(refreshed).toEqual([]);
  });

  it("quirk: treats the slug as free when the slug lookup fails", async () => {
    const { database, service } = setUp();
    database.failNext("find slug");

    expect(await service.create({ ...GARAGE, slug: "house" })).toMatchObject({ slug: "house" });
  });

  it("reports a failed insert", async () => {
    const { database, service } = setUp();
    database.failNext("insert category");

    await expect(service.create(GARAGE)).rejects.toMatchObject(failure("Грешка при създаване на категория"));
  });
});

describe("category service – update", () => {
  it("changes only the given fields of only that category, and refreshes the public pages", async () => {
    const { database, service } = setUp();

    expect(await service.update(1, { is_active: false })).toEqual({ ...APARTMENT, is_active: false });
    expect(database.all()).toEqual([{ ...APARTMENT, is_active: false }, HOUSE, OFFICE]);
    expect(refreshed).toEqual(["categories", "public pages"]);
  });

  it("changes every field, and stores empty optional texts as null", async () => {
    const { service } = setUp();
    const all = { ...GARAGE, is_active: false };

    expect(await service.update(1, { ...all, name_en: "Garage", icon: "warehouse" })).toMatchObject({
      ...all,
      name_en: "Garage",
      icon: "warehouse",
    });
    expect(await service.update(1, { name_en: "", icon: "" })).toMatchObject({ ...all, name_en: null, icon: null });
  });

  it("accepts the category's own slug, but not that of another category", async () => {
    const { service } = setUp();

    expect(await service.update(1, { slug: "apartment" })).toEqual(APARTMENT);
    await expect(service.update(1, { slug: "house" })).rejects.toMatchObject(SLUG_TAKEN);
  });

  it("rejects invalid data and an unknown category", async () => {
    const { service } = setUp();

    await expect(service.update(1, { name_bg: "" })).rejects.toMatchObject({
      kind: "validation",
      details: [{ path: ["name_bg"], message: "Българското име е задължително" }],
    });
    await expect(service.update(999, { is_active: false })).rejects.toMatchObject(NOT_FOUND);
  });

  it("reports a failed update", async () => {
    const { database, service } = setUp();
    database.failNext("update category");

    await expect(service.update(1, { is_active: false })).rejects.toMatchObject(
      failure("Грешка при обновяване на категория")
    );
  });
});

describe("category service – remove", () => {
  it("deletes only that category and refreshes the public pages", async () => {
    const { database, service } = setUp({ usedIds: [2] });
    await service.remove(1);

    expect(database.all()).toEqual([HOUSE, OFFICE]);
    expect(refreshed).toEqual(["categories", "public pages"]);
  });

  it("keeps a category that has listings", async () => {
    const { database, service } = setUp({ usedIds: [1] });

    await expect(service.remove(1)).rejects.toMatchObject({
      kind: "in-use",
      message: "Не можете да изтриете категория, която има свързани имоти",
    });
    expect(database.all()).toEqual(SEED);
  });

  it("keeps the category when the listings check or the delete fails", async () => {
    const { database, service } = setUp();
    database.failNext("read listings");
    await expect(service.remove(1)).rejects.toMatchObject(failure("Грешка при проверка на имоти"));

    database.failNext("delete category");
    await expect(service.remove(1)).rejects.toMatchObject(failure("Грешка при изтриване на категория"));
    expect(database.all()).toEqual(SEED);
  });
});

describe("parseCategoryId", () => {
  it("reads the id, or rejects it with the categories message", () => {
    expect(parseCategoryId("7")).toBe(7);
    expect(() => parseCategoryId("abc")).toThrow("Невалиден ID на категория");
  });
});
