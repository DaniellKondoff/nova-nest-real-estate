import { describe, expect, it } from "vitest";
import { createInMemoryPhotoStorage } from "@/modules/listings/photos/adapters/in-memory";
import { supabasePhotoStorage } from "@/modules/listings/photos/adapters/storage/supabase-photo-storage";
import { installPropertiesBackend } from "@/test/fakes/properties-backend";

const hol = new File(["x"], "hol.jpg", { type: "image/jpeg" });

describe("Supabase photo storage", () => {
  it("stores the file under the property and answers its public address", async () => {
    const backend = installPropertiesBackend();
    const url = await supabasePhotoStorage.upload(7, hol);

    expect(url).toMatch(/\/property-images\/7\/[^/]+\.jpg$/);
    expect(backend.hasFile(url)).toBe(true);
  });

  it("rejects with the upload's message", async () => {
    installPropertiesBackend().failNext("upload");

    await expect(supabasePhotoStorage.upload(7, hol)).rejects.toMatchObject({
      name: "ListingError",
      kind: "storage",
      message: "Качването на изображение неуспешно. Опитайте отново.",
    });
  });
});

describe("in-memory photo storage", () => {
  it("stores files and fails once when told to", async () => {
    const { storage, files, failNext } = createInMemoryPhotoStorage();
    failNext("Няма място");

    await expect(storage.upload(7, hol)).rejects.toMatchObject({ kind: "storage", message: "Няма място" });
    const url = await storage.upload(7, hol);
    expect(files()).toEqual([url]);
  });
});
