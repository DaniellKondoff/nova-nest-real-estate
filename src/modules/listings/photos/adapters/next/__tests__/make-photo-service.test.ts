import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePhotoService } from "@/modules/listings/photos/adapters/next/make-photo-service";
import { installPropertiesDatabase } from "@/test/fakes/properties-database";
import { server } from "@/test/msw-server";

const refreshed: string[] = [];
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => refreshed.push(path),
  revalidateTag: () => {},
  unstable_cache: (load: unknown) => load,
}));

const PUBLIC = "http://database.test/storage/v1/object/public/property-images";

beforeEach(() => {
  refreshed.length = 0;
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  return () => vi.unstubAllEnvs();
});

/** The rules are tested with the use cases; this is about what they are wired to. */
describe("makePhotoService", () => {
  it("removes rows and files, and refreshes the public pages", async () => {
    const files: string[] = [];
    const database = installPropertiesDatabase({
      photos: [
        { id: 1, property_id: 7, url: `${PUBLIC}/7/a.jpg`, is_primary: true },
        { id: 2, property_id: 7, url: `${PUBLIC}/7/b.jpg`, is_primary: false },
      ],
    });
    server.use(
      http.delete("http://database.test/storage/v1/object/property-images", async ({ request }) => {
        files.push(...((await request.json()) as { prefixes: string[] }).prefixes);
        return HttpResponse.json([]);
      })
    );
    await makePhotoService(database.client).remove(7, { imageIds: [1] });

    expect(database.rows("property_images")).toMatchObject([{ id: 2, is_primary: true }]);
    expect(files).toEqual(["7/a.jpg"]);
    expect(refreshed).toEqual(["/"]);
  });
});
