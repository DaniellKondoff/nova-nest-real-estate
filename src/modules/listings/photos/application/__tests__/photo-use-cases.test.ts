// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createInMemoryPhotoRepository } from "@/modules/listings/photos/adapters/in-memory";
import { parseNewPhotos, parsePhotoIds } from "@/modules/listings/photos/adapters/next/photo-bodies";
import { createPhotoUseCases } from "../photo-use-cases";

const stored = (id: number, property_id: number) => ({
  id,
  property_id,
  url: `/${id}.jpg`,
  alt_text_bg: null,
  is_primary: id === 1,
  sort_order: id,
});

/** Property 7 has photos 1 (the main one), 3 and 4; photo 2 belongs to property 8. */
function setUp({ filesFail = false } = {}) {
  const { repository, rows } = createInMemoryPhotoRepository({
    propertyIds: [7],
    photos: [stored(1, 7), stored(2, 8), stored(3, 7), stored(4, 7)],
  });
  const removedFiles: string[] = [];
  let refreshed = 0;
  const useCases = createPhotoUseCases({
    photos: repository,
    files: {
      async remove(urls) {
        if (filesFail) throw new Error("storage down");
        removedFiles.push(...urls);
      },
    },
    pages: { revalidate: () => void refreshed++ },
    parseNewPhotos,
    parsePhotoIds,
  });
  return { ...useCases, rows, removedFiles, refreshed: () => refreshed };
}

describe("adding photos", () => {
  it("stores the rows under the property, answers them and refreshes the public pages", async () => {
    const { add, rows, refreshed } = setUp();
    const added = await add(7, {
      images: [{ property_id: 99, url: "/a.jpg", alt_text_bg: "Къща", is_primary: true, sort_order: 3 }, { url: "/b.jpg" }],
    });

    expect(added).toEqual([
      { id: 5, property_id: 7, url: "/a.jpg", alt_text_bg: "Къща", is_primary: true, sort_order: 3 },
      { id: 6, property_id: 7, url: "/b.jpg", alt_text_bg: null, is_primary: false, sort_order: 0 },
    ]);
    expect(rows().slice(4)).toEqual(added);
    expect(refreshed()).toBe(1);
  });

  it.each([{}, { images: [] }, { images: "/a.jpg" }])("needs a list of photos, not %j", async (body) => {
    const { add, rows, refreshed } = setUp();

    await expect(add(99, body)).rejects.toMatchObject({ kind: "validation", message: "Моля предоставете снимки" });
    expect(rows()).toHaveLength(4);
    expect(refreshed()).toBe(0);
  });

  it("needs a property that exists", async () => {
    const { add, rows, refreshed } = setUp();

    await expect(add(99, { images: [{ url: "/a.jpg" }] })).rejects.toMatchObject({ kind: "not-found", message: "Имотът не е намерен" });
    expect(rows()).toHaveLength(4);
    expect(refreshed()).toBe(0);
  });
});

describe("removing photos", () => {
  it("deletes the rows and their files, and refreshes the public pages", async () => {
    const { remove, rows, removedFiles, refreshed } = setUp();
    await remove(7, { imageIds: [3] });

    expect(rows()).toEqual([stored(1, 7), stored(2, 8), stored(4, 7)]);
    expect(removedFiles).toEqual(["/3.jpg"]);
    expect(refreshed()).toBe(1);
  });

  it("leaves photos of another property alone", async () => {
    const { remove, rows, removedFiles } = setUp();
    await remove(7, { imageIds: [2] });

    expect(rows()).toHaveLength(4);
    expect(removedFiles).toEqual([]);
  });

  it("makes the next photo the main one when the main one goes", async () => {
    const { remove, rows } = setUp();
    await remove(7, { imageIds: [1] });

    expect(rows().map((row) => [row.id, row.is_primary])).toEqual([
      [2, false],
      [3, true],
      [4, false],
    ]);
  });

  it("removes the last photos too", async () => {
    const { remove, rows } = setUp();
    await remove(7, { imageIds: [1, 3, 4] });

    expect(rows()).toEqual([stored(2, 8)]);
  });

  it("succeeds when the files can't be removed", async () => {
    const { remove, rows, refreshed } = setUp({ filesFail: true });
    await remove(7, { imageIds: [3] });

    expect(rows()).toHaveLength(3);
    expect(refreshed()).toBe(1);
  });

  it.each([{}, { imageIds: [] }, { imageIds: 1 }])("needs a list of ids, not %j", async (body) => {
    const { remove, rows, refreshed } = setUp();

    await expect(remove(7, body)).rejects.toMatchObject({
      kind: "validation",
      message: "Моля предоставете ID на снимки за изтриване",
    });
    expect(rows()).toHaveLength(4);
    expect(refreshed()).toBe(0);
  });
});
