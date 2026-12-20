import { describe, expect, it } from "vitest";
import { installPropertiesDatabase } from "@/test/fakes/properties-database";
import { createSupabasePhotoRepository } from "../supabase-photo-repository";

function setUp() {
  const database = installPropertiesDatabase({
    properties: [{ id: 7 }],
    photos: [
      { id: 1, property_id: 7, url: "/1.jpg", alt_text_bg: null, is_primary: true, sort_order: 0, filename: "1" },
      { id: 2, property_id: 7, url: "/2.jpg", alt_text_bg: null, is_primary: false, sort_order: 1 },
      { id: 3, property_id: 8, url: "/3.jpg", alt_text_bg: null, is_primary: false, sort_order: 0 },
    ],
  });
  return { database, repository: createSupabasePhotoRepository(database.client) };
}

const NEW = { url: "/a.jpg", alt_text_bg: "Къща", is_primary: true, sort_order: 2 };

describe("Supabase photo repository", () => {
  it("knows which properties exist", async () => {
    const { repository } = setUp();

    expect(await repository.propertyExists(7)).toBe(true);
    expect(await repository.propertyExists(9)).toBe(false);
  });

  it("quirk: a failed lookup counts as a missing property", async () => {
    const { repository, database } = setUp();
    database.failNext("read properties");

    expect(await repository.propertyExists(7)).toBe(false);
  });

  it("stores photos under the property and answers the new rows", async () => {
    const { repository, database } = setUp();
    const added = await repository.insert(7, [NEW, { ...NEW, is_primary: false, sort_order: 3 }]);

    expect(added).toEqual([
      { id: 4, property_id: 7, ...NEW },
      { id: 5, property_id: 7, ...NEW, is_primary: false, sort_order: 3 },
    ]);
    expect(database.rows("property_images").slice(3)).toEqual(added);
  });

  it("lists the photos of a property", async () => {
    const { repository } = setUp();

    expect(await repository.listOf(7)).toEqual([
      { id: 1, property_id: 7, url: "/1.jpg", alt_text_bg: null, is_primary: true, sort_order: 0 },
      { id: 2, property_id: 7, url: "/2.jpg", alt_text_bg: null, is_primary: false, sort_order: 1 },
    ]);
  });

  it("deletes rows of that property only, and answers their addresses", async () => {
    const { repository, database } = setUp();

    expect(await repository.delete(7, [1, 3])).toEqual(["/1.jpg"]);
    expect(database.rows("property_images").map((row) => row.id)).toEqual([2, 3]);
  });

  it("makes one photo the main one", async () => {
    const { repository, database } = setUp();
    await repository.makePrimary(2);

    expect(database.rows("property_images").map((row) => row.is_primary)).toEqual([true, true, false]);
  });

  it("rejects with the admin's message when a write fails", async () => {
    const { repository, database } = setUp();
    database.failNext("insert property_images");
    await expect(repository.insert(7, [NEW])).rejects.toMatchObject({
      kind: "unavailable",
      message: "Грешка при запазване на снимките",
      cause: { message: "db down" },
    });
    const notRemoved = { kind: "unavailable", message: "Грешка при изтриване на снимките", cause: { message: "db down" } };
    database.failNext("delete property_images");
    await expect(repository.delete(7, [1])).rejects.toMatchObject(notRemoved);
    database.failNext("read property_images");
    await expect(repository.listOf(7)).rejects.toMatchObject(notRemoved);
    database.failNext("update property_images");
    await expect(repository.makePrimary(2)).rejects.toMatchObject(notRemoved);
  });
});
