import { describe, expect, it } from "vitest";
import type { PropertyData } from "@/modules/listings/property/application/ports.server";
import { installPropertiesDatabase } from "@/test/fakes/properties-database";
import { createSupabaseFeatureLinks, createSupabasePropertyRepository } from "..";

const DATA: PropertyData = {
  title_bg: "Къща с двор",
  title_en: null,
  description_bg: "Двуетажна къща с голям двор.",
  description_en: "House",
  address_bg: "ул. Бор 3",
  operation_type: "sale",
  status: "available",
  category_id: 4,
  neighborhood_id: 2,
  total_floors: 2,
  price_eur: 180000,
  floor: undefined,
};
/** What reaches the database: JSON has no undefined. */
const { floor: _, ...SENT } = DATA;

describe("Supabase property repository", () => {
  const setUp = () => {
    const database = installPropertiesDatabase({ properties: [{ id: 7, title_bg: "Стара къща", floor: 1, is_featured: true }] });
    return { database, repository: createSupabasePropertyRepository(database.client) };
  };

  it("stores a property with who created it, and answers only its id", async () => {
    const { database, repository } = setUp();

    expect(await repository.insert(DATA, "admin-1")).toEqual({ id: 8 });
    expect(database.rows("properties")[1]).toEqual({ id: 8, ...SENT, created_by: "admin-1" });
  });

  it("changes only the given columns of that property", async () => {
    const { database, repository } = setUp();

    expect(await repository.update(7, DATA)).toEqual({ id: 7 });
    expect(database.rows("properties")).toEqual([{ id: 7, floor: 1, is_featured: true, ...SENT }]);
  });

  it("rejects with the admin's message when a write fails, or the property doesn't exist", async () => {
    const { database, repository } = setUp();
    database.failNext("insert properties");
    await expect(repository.insert(DATA, "admin-1")).rejects.toMatchObject({
      kind: "unavailable",
      message: "Грешка при създаване на имот",
      cause: { message: "db down" },
    });

    await expect(repository.update(99, DATA)).rejects.toMatchObject({
      kind: "unavailable",
      message: "Грешка при обновяване на имот",
      cause: { code: "PGRST116" },
    });
  });

  it("knows whether a property exists; a failed lookup counts as no", async () => {
    const { database, repository } = setUp();
    expect([await repository.exists(7), await repository.exists(99)]).toEqual([true, false]);
    database.failNext("read properties");

    expect(await repository.exists(7)).toBe(false);
  });

  it("deletes only that property, and doesn't mind one that isn't there", async () => {
    const database = installPropertiesDatabase({ properties: [{ id: 7 }, { id: 8 }] });
    const repository = createSupabasePropertyRepository(database.client);
    await repository.delete(7);
    await repository.delete(99);

    expect(database.rows("properties")).toEqual([{ id: 8 }]);
  });

  it("rejects with the admin's message when the property can't be deleted", async () => {
    const { database, repository } = setUp();
    database.failNext("delete properties");

    await expect(repository.delete(7)).rejects.toMatchObject({
      kind: "unavailable",
      message: "Грешка при изтриване на имот",
      cause: { message: "db down" },
    });
    expect(database.rows("properties")).toHaveLength(1);
  });
});

describe("Supabase feature links", () => {
  const OTHER = { property_id: 8, feature_id: 1 };
  const setUp = () => {
    const database = installPropertiesDatabase({ features: [{ property_id: 7, feature_id: 1 }, OTHER] });
    return { database, links: createSupabaseFeatureLinks(database.client), rows: () => database.rows("property_property_features") };
  };

  it("adds links", async () => {
    const { links, rows } = setUp();
    await links.add(9, [1, 2]);

    expect(rows().slice(2)).toEqual([
      { property_id: 9, feature_id: 1 },
      { property_id: 9, feature_id: 2 },
    ]);
  });

  it("replaces the links of one property", async () => {
    const { links, rows } = setUp();
    await links.replace(7, [2, 3]);

    expect(rows()).toEqual([OTHER, { property_id: 7, feature_id: 2 }, { property_id: 7, feature_id: 3 }]);
  });

  it("clears them without writing new ones", async () => {
    const { database, links, rows } = setUp();
    await links.replace(7, []);

    expect(rows()).toEqual([OTHER]);
    expect(database.queries()).toEqual(["delete property_property_features"]);
  });

  it("rejects when a write fails; new links are tried also after a failed removal", async () => {
    const { database, links, rows } = setUp();
    database.failNext("insert property_property_features");
    await expect(links.add(9, [1])).rejects.toMatchObject({ message: "db down" });
    database.failNext("delete property_property_features");

    await expect(links.replace(7, [2])).rejects.toMatchObject({ message: "db down" });
    expect(rows()).toHaveLength(3);
  });
});
