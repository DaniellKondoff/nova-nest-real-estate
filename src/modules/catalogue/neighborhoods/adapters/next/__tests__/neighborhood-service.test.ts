import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Neighborhood } from "@/modules/catalogue/neighborhoods/domain";
import { makeNeighborhoodService, parseNeighborhoodId } from "../make-neighborhood-service";
import { installNeighborhoodsDatabase } from "./neighborhoods-database";

/** What was refreshed since the start of the test. Next's own cache only works inside a running server. */
const refreshed = vi.hoisted(() => [] as string[]);
vi.mock("next/cache", () => ({ revalidateTag: (tag: string) => refreshed.push(tag) }));
vi.mock("@/lib/revalidate", () => ({ revalidatePublicPages: () => refreshed.push("public pages") }));

beforeEach(() => {
  refreshed.length = 0;
});

const DETAILS = {
  name_en: "Center",
  description: "Сърцето на града",
  center_lat: 42.42583,
  center_lng: 25.63452,
  amenities: ["парк", "училище"],
  transport_info: { buses: [1, 2] },
  seo_title: "Имоти в Център",
  seo_description: "Обяви в Център",
  seo_keywords: "център, имоти",
};
const NO_DETAILS = {
  name_en: null,
  description: null,
  center_lat: null,
  center_lng: null,
  amenities: null,
  transport_info: null,
  seo_title: null,
  seo_description: null,
  seo_keywords: null,
};
/** What the API treats as "none" in each optional field. */
const EMPTY_DETAILS = {
  name_en: "",
  description: "",
  center_lat: null,
  center_lng: null,
  amenities: "",
  transport_info: false,
  seo_title: "",
  seo_description: "",
  seo_keywords: "",
};

const CENTER: Neighborhood = { id: 1, name_bg: "Център", slug: "center", ...DETAILS };
const SAMARA: Neighborhood = { id: 2, name_bg: "Самара", slug: "samara", ...NO_DETAILS };
const LOZENETS: Neighborhood = { id: 3, name_bg: "Лозенец", slug: "lozenets", ...NO_DETAILS };
const SEED = [CENTER, SAMARA, LOZENETS];
const ZORA = { name_bg: "Зора", slug: "zora" };

const SLUG_TAKEN = { kind: "slug-taken", message: "Квартал с този slug вече съществува" };
const NOT_FOUND = { kind: "not-found", message: "Кварталът не е намерен" };
const ONE_COORDINATE = {
  path: ["center_lat", "center_lng"],
  message: "Ако е предоставена една координата, трябва да бъдат предоставени и двете",
};

function setUp(options?: { usedIds?: number[] }) {
  const database = installNeighborhoodsDatabase(SEED, options);
  return { database, service: makeNeighborhoodService(database.client) };
}

const failure = (message: string) => ({
  kind: "unavailable",
  message,
  cause: expect.objectContaining({ message: "db down" }),
});

describe("neighborhood service – read", () => {
  it("lists neighborhoods by Bulgarian name with all their columns", async () => {
    expect(await setUp().service.list()).toEqual([LOZENETS, SAMARA, CENTER]);
  });

  it("reports a failed list", async () => {
    const { database, service } = setUp();
    database.failNext("read neighborhoods");

    await expect(service.list()).rejects.toMatchObject(failure("Грешка при зареждане на квартали"));
  });

  it("gets one neighborhood, or rejects an unknown one as not-found", async () => {
    const { service } = setUp();

    expect(await service.get(1)).toEqual(CENTER);
    await expect(service.get(999)).rejects.toMatchObject(NOT_FOUND);
  });

  it("quirk: reports a failed lookup as not-found", async () => {
    const { database, service } = setUp();
    database.failNext("read neighborhoods");

    await expect(service.get(1)).rejects.toMatchObject(NOT_FOUND);
  });
});

describe("neighborhood service – create", () => {
  it("stores every field, returns the stored neighborhood and refreshes the public pages", async () => {
    const { database, service } = setUp();

    const created = await service.create({ ...ZORA, ...DETAILS });
    expect(created).toEqual({ id: 4, ...ZORA, ...DETAILS });
    expect(database.all()).toEqual([...SEED, created]);
    expect(refreshed).toEqual(["neighborhoods", "public pages"]);
  });

  it("stores missing optional fields as null", async () => {
    expect(await setUp().service.create(ZORA)).toEqual({ id: 4, ...ZORA, ...NO_DETAILS });
  });

  it("stores empty optional fields as null", async () => {
    expect(await setUp().service.create({ ...ZORA, ...EMPTY_DETAILS })).toEqual({ id: 4, ...ZORA, ...NO_DETAILS });
  });

  it("stores coordinates of 0", async () => {
    expect(await setUp().service.create({ ...ZORA, center_lat: 0, center_lng: 0 })).toMatchObject({
      center_lat: 0,
      center_lng: 0,
    });
  });

  it("accepts a name of exactly 100 characters, and coordinates outside the map", async () => {
    const body = { name_bg: "а".repeat(100), slug: "zora", center_lat: 91, center_lng: 181 };

    expect(await setUp().service.create(body)).toMatchObject(body);
  });

  it.each([
    ["an empty name", { name_bg: "" }, { path: ["name_bg"], message: "Българското име е задължително" }],
    [
      "a name over 100 characters",
      { name_bg: "а".repeat(101) },
      { path: ["name_bg"], message: "Българското име не може да бъде повече от 100 символа" },
    ],
    [
      "a Cyrillic slug",
      { slug: "зора" },
      { path: ["slug"], message: "Slug може да съдържа само малки букви, цифри и тирета" },
    ],
    ["only a latitude", { center_lat: 42.4 }, ONE_COORDINATE],
    ["only a longitude", { center_lng: 25.6 }, ONE_COORDINATE],
    ["a latitude with an empty longitude", { center_lat: 42.4, center_lng: null }, ONE_COORDINATE],
    ["a longitude with an empty latitude", { center_lat: null, center_lng: 25.6 }, ONE_COORDINATE],
  ])("rejects %s with its message", async (_label, change, issue) => {
    const { database, service } = setUp();

    await expect(service.create({ ...ZORA, ...change })).rejects.toMatchObject({
      kind: "validation",
      message: "Невалидни данни",
      details: [issue],
    });
    expect(database.all()).toEqual(SEED);
  });

  it.each(Object.keys(DETAILS).filter((field) => field !== "amenities" && field !== "transport_info"))(
    "rejects a %s of the wrong type",
    async (field) => {
      await expect(setUp().service.create({ ...ZORA, [field]: [] })).rejects.toMatchObject({
        kind: "validation",
        details: [{ path: [field] }],
      });
    }
  );

  it("refuses the slug of another neighborhood", async () => {
    const { database, service } = setUp();

    await expect(service.create({ ...ZORA, slug: "samara" })).rejects.toMatchObject(SLUG_TAKEN);
    expect(database.all()).toEqual(SEED);
    expect(refreshed).toEqual([]);
  });

  it("quirk: treats the slug as free when the slug lookup fails", async () => {
    const { database, service } = setUp();
    database.failNext("find slug");

    expect(await service.create({ ...ZORA, slug: "samara" })).toMatchObject({ slug: "samara" });
  });

  it("reports a failed insert", async () => {
    const { database, service } = setUp();
    database.failNext("insert neighborhood");

    await expect(service.create(ZORA)).rejects.toMatchObject(failure("Грешка при създаване на квартал"));
  });
});

describe("neighborhood service – update", () => {
  it("changes only the given fields of only that neighborhood, and refreshes the public pages", async () => {
    const { database, service } = setUp();
    const renamed = { ...CENTER, name_bg: "Център 2" };

    expect(await service.update(1, { name_bg: "Център 2" })).toEqual(renamed);
    expect(database.all()).toEqual([renamed, SAMARA, LOZENETS]);
    expect(refreshed).toEqual(["neighborhoods", "public pages"]);
  });

  it("changes every field", async () => {
    expect(await setUp().service.update(2, { ...ZORA, ...DETAILS })).toEqual({ id: 2, ...ZORA, ...DETAILS });
  });

  it("clears the optional fields that are sent empty", async () => {
    expect(await setUp().service.update(1, EMPTY_DETAILS)).toEqual({ ...CENTER, ...NO_DETAILS });
  });

  it("stores coordinates of 0", async () => {
    expect(await setUp().service.update(1, { center_lat: 0, center_lng: 0 })).toEqual({
      ...CENTER,
      center_lat: 0,
      center_lng: 0,
    });
  });

  it("accepts the neighborhood's own slug, but not that of another neighborhood", async () => {
    const { service } = setUp();

    expect(await service.update(1, { slug: "center" })).toEqual(CENTER);
    await expect(service.update(1, { slug: "samara" })).rejects.toMatchObject(SLUG_TAKEN);
  });

  it("rejects invalid data and an unknown neighborhood", async () => {
    const { service } = setUp();

    await expect(service.update(1, { name_bg: "" })).rejects.toMatchObject({
      kind: "validation",
      details: [{ path: ["name_bg"], message: "Българското име е задължително" }],
    });
    await expect(service.update(1, { center_lat: 42.4 })).rejects.toMatchObject({
      kind: "validation",
      details: [ONE_COORDINATE],
    });
    await expect(service.update(999, { description: "Нов" })).rejects.toMatchObject(NOT_FOUND);
  });

  it("reports a failed update", async () => {
    const { database, service } = setUp();
    database.failNext("update neighborhood");

    await expect(service.update(1, { description: "Нов" })).rejects.toMatchObject(
      failure("Грешка при обновяване на квартал")
    );
  });
});

describe("neighborhood service – remove", () => {
  it("deletes only that neighborhood and refreshes the public pages", async () => {
    const { database, service } = setUp({ usedIds: [2] });
    await service.remove(1);

    expect(database.all()).toEqual([SAMARA, LOZENETS]);
    expect(refreshed).toEqual(["neighborhoods", "public pages"]);
  });

  it("keeps a neighborhood that has listings", async () => {
    const { database, service } = setUp({ usedIds: [1] });

    await expect(service.remove(1)).rejects.toMatchObject({
      kind: "in-use",
      message: "Не можете да изтриете квартал, който има свързани имоти",
    });
    expect(database.all()).toEqual(SEED);
  });

  it("keeps the neighborhood when the listings check or the delete fails", async () => {
    const { database, service } = setUp();
    database.failNext("read listings");
    await expect(service.remove(1)).rejects.toMatchObject(failure("Грешка при проверка на имоти"));

    database.failNext("delete neighborhood");
    await expect(service.remove(1)).rejects.toMatchObject(failure("Грешка при изтриване на квартал"));
    expect(database.all()).toEqual(SEED);
    expect(refreshed).toEqual([]);
  });
});

describe("parseNeighborhoodId", () => {
  it("reads the id, or rejects it with the neighborhoods message", () => {
    expect(parseNeighborhoodId("7")).toBe(7);
    expect(() => parseNeighborhoodId("abc")).toThrow("Невалиден ID на квартал");
  });
});
