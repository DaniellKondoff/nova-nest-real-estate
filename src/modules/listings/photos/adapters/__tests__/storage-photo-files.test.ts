import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { storagePhotoFiles } from "@/modules/listings/photos/adapters/storage/storage-photo-files";
import { server } from "@/test/msw-server";

const PUBLIC = "http://database.test/storage/v1/object/public/property-images";

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  return () => vi.unstubAllEnvs();
});

describe("Storage photo files", () => {
  it("removes the files behind the addresses", async () => {
    const removed: string[] = [];
    server.use(
      http.delete("http://database.test/storage/v1/object/property-images", async ({ request }) => {
        removed.push(...((await request.json()) as { prefixes: string[] }).prefixes);
        return HttpResponse.json([]);
      })
    );
    await storagePhotoFiles.remove([`${PUBLIC}/7/a.jpg`, `${PUBLIC}/7/b.webp`]);

    expect(removed).toEqual(["7/a.jpg", "7/b.webp"]);
  });
});
