// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ACCEPTED_IMAGE_FILE_TYPES, MAX_IMAGE_FILE_SIZE_BYTES, validateImageFile } from "@/lib/validations";
import {
  MAX_PHOTO_BYTES,
  PHOTO_FILE_TYPES,
  addPhotoFiles,
  checkGallery,
  checkPhotoFiles,
  nextPrimaryPhoto,
  openGallery,
  photoCount,
  planPhotoRecords,
  removeNewPhoto,
  removeStoredPhoto,
  type PhotoFile,
  type PropertyPhoto,
} from "..";

const stored = (id: number): PropertyPhoto => ({ id, url: `/${id}.jpg`, is_primary: id === 1, sort_order: id - 1 });
const file = (overrides: Partial<PhotoFile> = {}): PhotoFile => ({ name: "hol.jpg", type: "image/jpeg", size: 1, ...overrides });
const files = (count: number) => Array.from({ length: count }, () => file());

describe("gallery draft", () => {
  it("opens with the stored photos, or empty for a new property", () => {
    expect(openGallery([stored(1)])).toEqual({ kept: [stored(1)], removedIds: [], added: [] });
    expect(openGallery()).toEqual({ kept: [], removedIds: [], added: [] });
  });

  it("remembers which stored photos to remove, in order", () => {
    const gallery = removeStoredPhoto(removeStoredPhoto(openGallery([stored(1), stored(2), stored(3)]), 3), 2);

    expect(gallery).toEqual({ kept: [stored(1)], removedIds: [3, 2], added: [] });
  });

  it("marks another photo as the main one when the main one is removed", () => {
    const gallery = removeStoredPhoto(openGallery([stored(1), stored(2), stored(3)]), 1);

    expect(gallery.kept).toEqual([{ ...stored(2), is_primary: true }, stored(3)]);
  });

  it("adds new files after the earlier ones and removes one by its position", () => {
    const [a, b, c] = ["a", "b", "c"].map((name) => file({ name }));
    const gallery = addPhotoFiles(addPhotoFiles(openGallery(), [a]), [b, c]);
    expect(gallery.added).toEqual([a, b, c]);

    expect(removeNewPhoto(gallery, 1).added).toEqual([a, c]);
  });

  it("counts kept and new photos", () => {
    const gallery = addPhotoFiles(removeStoredPhoto(openGallery([stored(1), stored(2), stored(3)]), 1), [file()]);

    expect(photoCount(gallery)).toBe(3);
  });

  it("needs at least one photo, kept or new", () => {
    expect(checkGallery(openGallery())).toBe("Моля, добавете поне една снимка");
    expect(checkGallery(openGallery([stored(1)]))).toBeNull();
    expect(checkGallery(addPhotoFiles(openGallery(), [file()]))).toBeNull();
  });
});

describe("nextPrimaryPhoto", () => {
  const at = (id: number, sort_order: number, is_primary = false): PropertyPhoto => ({ id, url: "", sort_order, is_primary });

  it("is the first photo in display order; of two in the same place, the older one", () => {
    expect(nextPrimaryPhoto([at(1, 5), at(2, 3), at(3, 4)])?.id).toBe(2);
    expect(nextPrimaryPhoto([at(5, 3), at(2, 3), at(4, 3)])?.id).toBe(2);
  });

  it("is none when there is a main photo, or no photo at all", () => {
    expect(nextPrimaryPhoto([at(1, 0), at(2, 1, true)])).toBeNull();
    expect(nextPrimaryPhoto([])).toBeNull();
  });
});

describe("photo file rules", () => {
  it("accepts files up to 10 photos in total", () => {
    expect(checkPhotoFiles(files(10), 0)).toBeNull();
    expect(checkPhotoFiles(files(1), 9)).toBeNull();
  });

  it("says when the gallery is full, also for a bad file", () => {
    expect(checkPhotoFiles(files(1), 10)).toBe("Максимум 10 снимки");
    expect(checkPhotoFiles([file({ type: "image/gif" })], 11)).toBe("Максимум 10 снимки");
  });

  it("says how many more fit, before it looks at the files", () => {
    expect(checkPhotoFiles([...files(3), file({ type: "image/gif" })], 7)).toBe("Можете да добавите само още 3 снимки");
  });

  it("refuses them all for the first bad file", () => {
    const gif = file({ type: "image/gif" });
    const big = file({ size: MAX_PHOTO_BYTES + 1 });

    expect(checkPhotoFiles([file(), gif, big], 0)).toBe("Невалиден тип на файл (jpg, jpeg, png, webp).");
    expect(checkPhotoFiles([file(), big, gif], 0)).toBe("Файлът е твърде голям (макс. 5MB).");
  });

  it("checks a file exactly like the upload does", () => {
    expect(PHOTO_FILE_TYPES).toEqual(ACCEPTED_IMAGE_FILE_TYPES);
    expect(MAX_PHOTO_BYTES).toBe(MAX_IMAGE_FILE_SIZE_BYTES);
    const types = [...PHOTO_FILE_TYPES, "image/gif", "application/pdf", ""];
    for (const candidate of types.flatMap((type) => [1, MAX_PHOTO_BYTES, MAX_PHOTO_BYTES + 1].map((size) => file({ type, size })))) {
      const upload = validateImageFile(candidate as File);

      expect(checkPhotoFiles([candidate], 0)).toBe(upload.valid ? null : upload.error);
    }
  });
});

describe("photo records", () => {
  it("for a new property: the first photo is the main one, numbered from 0, described by the title", () => {
    expect(planPhotoRecords({ kept: [], urls: ["/a.jpg", "/b.jpg"], title: "Къща с двор" })).toEqual([
      { url: "/a.jpg", alt_text_bg: "Къща с двор", is_primary: true, sort_order: 0 },
      { url: "/b.jpg", alt_text_bg: "Къща с двор", is_primary: false, sort_order: 1 },
    ]);
  });

  it("with kept photos no new one is the main photo, and they come after the last one", () => {
    const records = planPhotoRecords({ kept: [stored(6), stored(2)], urls: ["/a.jpg", "/b.jpg"], title: "Къща" });

    expect(records.map((record) => [record.is_primary, record.sort_order])).toEqual([
      [false, 6],
      [false, 7],
    ]);
  });
});
