import { describe, expect, it } from "vitest";
import { installPropertiesDatabase } from "@/test/fakes/properties-database";
import { createSupabasePhotoRepository } from "../supabase-photo-repository";

function setUp() {
  const database = installPropertiesDatabase({
    properties: [{ id: 7 }],
    photos: [
      { id: 1, property_id: 7 },
      { id: 2, property_id: 7 },
      { id: 3, property_id: 8 },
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

  it("deletes the rows with the given ids, of any property", async () => {
    const { repository, database } = setUp();
    await repository.delete([1, 3]);

    expect(database.rows("property_images").map((row) => row.id)).toEqual([2]);
  });

  it("rejects with the admin's message when a write fails", async () => {
    const { repository, database } = setUp();
    database.failNext("insert property_images");
    await expect(repository.insert(7, [NEW])).rejects.toMatchObject({
      kind: "unavailable",
      message: "Грешка при запазване на снимките",
      cause: { message: "db down" },
    });
    database.failNext("delete property_images");

    await expect(repository.delete([1])).rejects.toMatchObject({
      kind: "unavailable",
      message: "Грешка при изтриване на снимките",
      cause: { message: "db down" },
    });
  });
});
