// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createInMemoryPhotoRepository } from "@/modules/listings/photos/adapters/in-memory";
import { parseNewPhotos, parsePhotoIds } from "@/modules/listings/photos/adapters/next/photo-bodies";
import { createPhotoUseCases } from "../photo-use-cases";

const stored = (id: number, property_id: number) => ({ id, property_id, url: `/${id}.jpg`, alt_text_bg: null, is_primary: false, sort_order: 0 });

function setUp() {
  const { repository, rows } = createInMemoryPhotoRepository({ propertyIds: [7], photos: [stored(1, 7), stored(2, 8)] });
  let refreshed = 0;
  const useCases = createPhotoUseCases({
    photos: repository,
    pages: { revalidate: () => void refreshed++ },
    parseNewPhotos,
    parsePhotoIds,
  });
  return { ...useCases, rows, refreshed: () => refreshed };
}

describe("adding photos", () => {
  it("stores the rows under the property, answers them and refreshes the public pages", async () => {
    const { add, rows, refreshed } = setUp();
    const added = await add(7, {
      images: [{ property_id: 99, url: "/a.jpg", alt_text_bg: "Къща", is_primary: true, sort_order: 3 }, { url: "/b.jpg" }],
    });

    expect(added).toEqual([
      { id: 3, property_id: 7, url: "/a.jpg", alt_text_bg: "Къща", is_primary: true, sort_order: 3 },
      { id: 4, property_id: 7, url: "/b.jpg", alt_text_bg: null, is_primary: false, sort_order: 0 },
    ]);
    expect(rows().slice(2)).toEqual(added);
    expect(refreshed()).toBe(1);
  });

  it.each([{}, { images: [] }, { images: "/a.jpg" }])("needs a list of photos, not %j", async (body) => {
    const { add, rows, refreshed } = setUp();

    await expect(add(99, body)).rejects.toMatchObject({ kind: "validation", message: "Моля предоставете снимки" });
    expect(rows()).toHaveLength(2);
    expect(refreshed()).toBe(0);
  });

  it("needs a property that exists", async () => {
    const { add, rows, refreshed } = setUp();

    await expect(add(99, { images: [{ url: "/a.jpg" }] })).rejects.toMatchObject({ kind: "not-found", message: "Имотът не е намерен" });
    expect(rows()).toHaveLength(2);
    expect(refreshed()).toBe(0);
  });
});

describe("removing photos", () => {
  it("quirk: deletes every row it is asked to, also of another property, and refreshes the public pages", async () => {
    const { remove, rows, refreshed } = setUp();
    await remove({ imageIds: [2] });

    expect(rows().map((row) => row.id)).toEqual([1]);
    expect(refreshed()).toBe(1);
  });

  it.each([{}, { imageIds: [] }, { imageIds: 1 }])("needs a list of ids, not %j", async (body) => {
    const { remove, rows, refreshed } = setUp();

    await expect(remove(body)).rejects.toMatchObject({
      kind: "validation",
      message: "Моля предоставете ID на снимки за изтриване",
    });
    expect(rows()).toHaveLength(2);
    expect(refreshed()).toBe(0);
  });
});
