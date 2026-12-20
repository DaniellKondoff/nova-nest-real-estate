import { beforeEach, describe, expect, it, vi } from "vitest";
import { feature } from "@/test/fakes/features-backend";
import { installFeaturesDatabase } from "@/test/fakes/features-database";
import { makeFeatureService, parseFeatureId } from "../make-feature-service";

/** What was refreshed since the start of the test. Next's own cache only works inside a running server. */
const refreshed = vi.hoisted(() => [] as string[]);
vi.mock("next/cache", () => ({ revalidateTag: (tag: string) => refreshed.push(tag) }));
vi.mock("@/lib/revalidate", () => ({ revalidatePublicPages: () => refreshed.push("public pages") }));

beforeEach(() => {
  refreshed.length = 0;
});

const PARKING = feature({
  id: 1,
  name_bg: "Паркинг",
  name_en: "Parking",
  category: "exterior",
  icon: "car",
  sort_order: 2,
});
const ELEVATOR = feature({ id: 2, name_bg: "Асансьор", sort_order: 1, created_at: "2026-01-02T00:00:00+00:00" });
const CELLAR = feature({ id: 3, name_bg: "Мазе", sort_order: 1, created_at: "2026-01-01T00:00:00+00:00" });
const SEED = [PARKING, ELEVATOR, CELLAR];

function setUp(options?: { usedIds?: number[] }) {
  const database = installFeaturesDatabase(SEED, options);
  return { database, service: makeFeatureService(database.client) };
}

const failure = (message: string) => ({
  kind: "unavailable",
  message,
  cause: expect.objectContaining({ message: "db down" }),
});

describe("feature service – read", () => {
  it("lists features by sort order, then by creation date, with exactly the columns of a feature", async () => {
    expect(await setUp().service.list()).toEqual([CELLAR, ELEVATOR, PARKING]);
  });

  it("gets one feature", async () => {
    expect(await setUp().service.get(1)).toEqual(PARKING);
  });

  it("rejects an unknown feature as not-found", async () => {
    await expect(setUp().service.get(999)).rejects.toMatchObject({
      kind: "not-found",
      message: "Характеристиката не е намерена",
    });
  });

  it("tells a failed list and a failed lookup apart", async () => {
    const { database, service } = setUp();
    database.failNext("read features");
    await expect(service.list()).rejects.toMatchObject(failure("Грешка при зареждане на характеристики"));

    database.failNext("read features");
    await expect(service.get(1)).rejects.toMatchObject(failure("Грешка при зареждане на характеристика"));
  });
});

describe("feature service – create", () => {
  it("stores every field, returns the stored feature and refreshes the public pages", async () => {
    const { database, service } = setUp();
    const body = {
      name_bg: "Гараж",
      name_en: "Garage",
      category: "building",
      icon: "warehouse",
      is_active: false,
      sort_order: 5,
    };

    const created = await service.create(body);
    expect(created).toEqual({ ...body, id: 4, created_at: "2026-06-01T00:00:00+00:00" });
    expect(database.all()).toContainEqual(created);
    expect(refreshed).toEqual(["features", "public pages"]);
  });

  it("fills in the defaults, and stores missing or empty optional texts as null", async () => {
    const { service } = setUp();
    const defaults = { name_en: null, icon: null, is_active: true, sort_order: 0 };

    expect(await service.create({ name_bg: "Гараж", category: "building" })).toMatchObject(defaults);
    expect(await service.create({ name_bg: "Гараж", category: "building", name_en: "", icon: "" })).toMatchObject(
      defaults
    );
  });

  it.each([
    ["an empty name", { name_bg: "" }, "name_bg", "Българското име е задължително"],
    [
      "a name over 100 characters",
      { name_bg: "а".repeat(101) },
      "name_bg",
      "Българското име не може да бъде повече от 100 символа",
    ],
    ["an unknown category", { category: "garden" }, "category", "Невалидна категория"],
  ])("rejects %s with its message", async (_label, change, field, message) => {
    const { database, service } = setUp();

    await expect(service.create({ name_bg: "Гараж", category: "building", ...change })).rejects.toMatchObject({
      kind: "validation",
      message: "Невалидни данни",
      details: [{ path: [field], message }],
    });
    expect(database.all()).toHaveLength(3);
  });

  it.each([-1, 1.5, "1"])("rejects %j as a sort order", async (sort_order) => {
    await expect(
      setUp().service.create({ name_bg: "Гараж", category: "building", sort_order })
    ).rejects.toMatchObject({ kind: "validation", details: [{ path: ["sort_order"] }] });
  });

  it("reports a failed insert", async () => {
    const { database, service } = setUp();
    database.failNext("insert feature");

    await expect(service.create({ name_bg: "Гараж", category: "building" })).rejects.toMatchObject(
      failure("Грешка при създаване на характеристика")
    );
  });
});

describe("feature service – update", () => {
  it("changes only the given fields of only that feature, and refreshes the public pages", async () => {
    const { database, service } = setUp();

    expect(await service.update(1, { is_active: false })).toEqual({ ...PARKING, is_active: false });
    expect(database.all()).toEqual([{ ...PARKING, is_active: false }, ELEVATOR, CELLAR]);
    expect(refreshed).toEqual(["features", "public pages"]);
  });

  it("changes every field, and stores empty optional texts as null", async () => {
    const { service } = setUp();
    const all = { name_bg: "Гараж", category: "building", is_active: false, sort_order: 0 };

    expect(await service.update(1, { ...all, name_en: "Garage", icon: "warehouse" })).toMatchObject({
      ...all,
      name_en: "Garage",
      icon: "warehouse",
    });
    expect(await service.update(1, { name_en: "", icon: "" })).toMatchObject({ ...all, name_en: null, icon: null });
  });

  it("rejects invalid data and an unknown feature", async () => {
    const { service } = setUp();

    await expect(service.update(1, { name_bg: "" })).rejects.toMatchObject({
      kind: "validation",
      details: [{ path: ["name_bg"], message: "Българското име е задължително" }],
    });
    await expect(service.update(999, { is_active: false })).rejects.toMatchObject({ kind: "not-found" });
  });

  it("reports a failed update", async () => {
    const { database, service } = setUp();
    database.failNext("update feature");

    await expect(service.update(1, { is_active: false })).rejects.toMatchObject(
      failure("Грешка при обновяване на характеристика")
    );
  });
});

describe("feature service – remove", () => {
  it("deletes only that feature and refreshes the public pages", async () => {
    const { database, service } = setUp({ usedIds: [2] });
    await service.remove(1);

    expect(database.all()).toEqual([ELEVATOR, CELLAR]);
    expect(refreshed).toEqual(["features", "public pages"]);
  });

  it("keeps a feature that a listing uses", async () => {
    const { database, service } = setUp({ usedIds: [1] });

    await expect(service.remove(1)).rejects.toMatchObject({
      kind: "in-use",
      message: "Не можете да изтриете характеристика, която се използва в имоти",
    });
    expect(database.all()).toHaveLength(3);
  });

  it("keeps the feature when the usage check or the delete fails", async () => {
    const { database, service } = setUp();
    database.failNext("read usage");
    await expect(service.remove(1)).rejects.toMatchObject(
      failure("Грешка при проверка на използване на характеристика")
    );

    database.failNext("delete feature");
    await expect(service.remove(1)).rejects.toMatchObject(failure("Грешка при изтриване на характеристика"));
    expect(database.all()).toHaveLength(3);
    expect(refreshed).toEqual([]);
  });
});

describe("parseFeatureId", () => {
  it("reads the id, or rejects it with the features message", () => {
    expect(parseFeatureId("7")).toBe(7);
    expect(() => parseFeatureId("abc")).toThrow("Невалиден ID на характеристика");
  });
});
