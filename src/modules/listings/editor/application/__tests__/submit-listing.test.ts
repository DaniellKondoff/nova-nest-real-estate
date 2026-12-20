// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createInMemoryPhotoGateway, createInMemoryPhotoStorage } from "@/modules/listings/photos/adapters/in-memory";
import { addPhotoFiles, openGallery, removeStoredPhoto, type PropertyPhoto } from "@/modules/listings/photos/domain";
import { createInMemoryPropertyGateway } from "@/modules/listings/property/adapters/in-memory";
import type { PropertyDraft } from "@/modules/listings/property/domain";
import { submitListing } from "../submit-listing";

const DRAFT: PropertyDraft = {
  title_bg: "Къща с двор",
  description_bg: "Двуетажна къща с голям двор.",
  address_bg: "ул. Бор 3",
  price_eur: 180000,
  operation_type: "sale",
  status: "available",
  category_id: 4,
  neighborhood_id: 2,
};
const OLD = { ...DRAFT, title_bg: "Стара къща" };
const STORED: PropertyPhoto[] = [
  { id: 1, url: "/1.jpg", alt_text_bg: null, is_primary: true, sort_order: 0 },
  { id: 2, url: "/2.jpg", alt_text_bg: null, is_primary: false, sort_order: 1 },
];
const file = (name: string) => new File(["x"], name, { type: "image/jpeg" });

const stored = openGallery<File>(STORED);
const withNew = (gallery = openGallery<File>()) => addPhotoFiles(gallery, [file("a.jpg"), file("b.jpg")]);

/** Property 7 is stored, with two photos. */
function setUp() {
  const properties = createInMemoryPropertyGateway({ 7: OLD });
  const photos = createInMemoryPhotoGateway({ 7: STORED });
  const storage = createInMemoryPhotoStorage();
  return {
    ports: { properties: properties.gateway, photos: photos.gateway, storage: storage.storage },
    properties,
    photos,
    storage,
  };
}

describe("submitting a new listing", () => {
  it("stores the property, then its photos with the first as the main one", async () => {
    const { ports, properties, photos, storage } = setUp();

    expect(await submitListing({ draft: DRAFT, gallery: withNew() }, ports)).toEqual({ ok: true });
    expect(properties.property(8)).toEqual(DRAFT);
    expect(photos.photosOf(8)).toEqual([
      { id: 3, url: "memory://8/a.jpg", alt_text_bg: "Къща с двор", is_primary: true, sort_order: 0 },
      { id: 4, url: "memory://8/b.jpg", alt_text_bg: "Къща с двор", is_primary: false, sort_order: 1 },
    ]);
    expect(storage.files()).toEqual(["memory://8/a.jpg", "memory://8/b.jpg"]);
  });

  it("asks for a photo before it stores anything", async () => {
    const { ports, properties } = setUp();

    expect(await submitListing({ draft: DRAFT, gallery: openGallery<File>() }, ports)).toEqual({
      ok: false,
      field: "photos",
      message: "Моля, добавете поне една снимка",
    });
    expect(properties.count()).toBe(1);
  });

  it("reports a property that can't be stored, and uploads nothing", async () => {
    const { ports, properties, storage } = setUp();
    properties.failNext("Грешка при създаване на имот");

    expect(await submitListing({ draft: DRAFT, gallery: withNew() }, ports)).toStrictEqual({
      ok: false,
      message: "Грешка при създаване на имот",
    });
    expect(storage.files()).toEqual([]);
  });

  it("passes on what the server finds wrong with the fields", async () => {
    const { ports } = setUp();

    expect(await submitListing({ draft: { ...DRAFT, category_id: NaN }, gallery: withNew() }, ports)).toEqual({
      ok: false,
      message: "Невалидни данни",
      fieldErrors: { category_id: "Изберете тип имот" },
    });
  });

  it("reports a failed upload, and takes the property back", async () => {
    const { ports, properties, photos, storage } = setUp();
    storage.failNext("Качването не успя");

    expect(await submitListing({ draft: DRAFT, gallery: withNew() }, ports)).toEqual({ ok: false, message: "Качването не успя" });
    expect(properties.count()).toBe(1);
    expect(photos.photosOf(8)).toEqual([]);
  });

  it("reports refused photo rows, and takes the property back", async () => {
    const { ports, properties, photos } = setUp();
    photos.refuseNext("add");

    expect(await submitListing({ draft: DRAFT, gallery: withNew() }, ports)).toEqual({
      ok: false,
      message: "Грешка при запазване на снимките",
    });
    expect(properties.count()).toBe(1);
  });

  it("says that the property stays when it can't be taken back", async () => {
    const { ports, properties, storage } = setUp();
    storage.failNext("Качването не успя.");
    properties.failNext("Няма база", "remove");

    expect(await submitListing({ draft: DRAFT, gallery: withNew() }, ports)).toEqual({
      ok: false,
      message:
        "Качването не успя. Имотът остана в списъка без снимки. Добавете ги оттам, вместо да запазвате отново.",
    });
    expect(properties.count()).toBe(2);
  });
});

describe("submitting a stored listing", () => {
  const submit = (gallery: typeof stored, ports: ReturnType<typeof setUp>["ports"]) =>
    submitListing({ propertyId: 7, draft: DRAFT, gallery }, ports);

  it("stores the changed property and leaves untouched photos alone", async () => {
    const { ports, properties, photos } = setUp();
    photos.refuseNext("remove");
    photos.refuseNext("add");

    expect(await submit(stored, ports)).toEqual({ ok: true });
    expect(properties.property(7)).toEqual(DRAFT);
    expect(photos.photosOf(7)).toEqual(STORED);
    // Both refusals are still waiting, so neither call was made.
    expect(await ports.photos.remove(7, [1])).toBe(false);
    expect(await ports.photos.add(7, [])).toBe(false);
  });

  it("removes photos, and adds new ones after the kept ones", async () => {
    const { ports, photos } = setUp();

    expect(await submit(withNew(removeStoredPhoto(stored, 2)), ports)).toEqual({ ok: true });
    expect(photos.photosOf(7).map((photo) => [photo.url, photo.is_primary, photo.sort_order])).toEqual([
      ["/1.jpg", true, 0],
      ["memory://7/a.jpg", false, 1],
      ["memory://7/b.jpg", false, 2],
    ]);
  });

  it("makes the first new photo the main one when none is kept", async () => {
    const { ports, photos } = setUp();
    await submit(withNew(removeStoredPhoto(removeStoredPhoto(stored, 1), 2)), ports);

    expect(photos.photosOf(7).map((photo) => [photo.is_primary, photo.sort_order])).toEqual([
      [true, 0],
      [false, 1],
    ]);
  });

  it("asks for a photo when all are removed, and stores nothing", async () => {
    const { ports, properties } = setUp();
    const none = removeStoredPhoto(removeStoredPhoto(stored, 1), 2);

    expect(await submit(none, ports)).toMatchObject({ ok: false, field: "photos" });
    expect(properties.property(7)).toEqual(OLD);
  });

  it("reports a property that can't be stored, and touches no photos", async () => {
    const { ports, properties, photos } = setUp();
    properties.failNext("Грешка при обновяване на имот");

    expect(await submit(withNew(removeStoredPhoto(stored, 1)), ports)).toEqual({
      ok: false,
      message: "Грешка при обновяване на имот",
    });
    expect(photos.photosOf(7)).toEqual(STORED);
  });

  it("reports a failed upload; the removed photos are gone by then", async () => {
    const { ports, photos, storage } = setUp();
    storage.failNext("Качването не успя");

    expect(await submit(withNew(removeStoredPhoto(stored, 1)), ports)).toEqual({ ok: false, message: "Качването не успя" });
    expect(photos.photosOf(7)).toEqual([STORED[1]]);
  });

  it.each([
    ["remove", "Грешка при изтриване на снимките", 2],
    ["add", "Грешка при запазване на снимките", 1],
  ] as const)("reports it when the server refuses to %s photos, and saving again finishes the work", async (operation, message, left) => {
    const { ports, photos } = setUp();
    const gallery = withNew(removeStoredPhoto(stored, 1));
    photos.refuseNext(operation);

    expect(await submit(gallery, ports)).toEqual({ ok: false, message });
    expect(photos.photosOf(7)).toHaveLength(left);
    expect(await submit(gallery, ports)).toEqual({ ok: true });
    expect(photos.photosOf(7).map((photo) => photo.url)).toEqual(["/2.jpg", "memory://7/a.jpg", "memory://7/b.jpg"]);
  });
});
