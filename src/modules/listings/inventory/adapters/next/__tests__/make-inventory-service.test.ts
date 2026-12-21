import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeInventoryService } from "@/modules/listings/inventory/adapters/next/make-inventory-service";
import { installPropertiesDatabase } from "@/test/fakes/properties-database";
import { server } from "@/test/msw-server";

const refreshed: string[] = [];
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => refreshed.push(path),
  revalidateTag: () => {},
  unstable_cache: (load: unknown) => load,
}));

const PUBLIC = "http://database.test/storage/v1/object/public/property-images";
const BUCKET = "http://database.test/storage/v1/object/property-images";

beforeEach(() => {
  refreshed.length = 0;
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  return () => vi.unstubAllEnvs();
});

/** Listings 7 (two photos) and 8 (one photo), behind the real Supabase client. */
function setUp() {
  const database = installPropertiesDatabase({
    properties: [{ id: 7 }, { id: 8 }],
    photos: [
      { id: 1, property_id: 7, url: `${PUBLIC}/7/a.jpg` },
      { id: 2, property_id: 7, url: `${PUBLIC}/7/b.jpg` },
      { id: 3, property_id: 8, url: `${PUBLIC}/8/c.jpg` },
    ],
  });
  const removedFiles: string[] = [];
  server.use(
    http.delete(BUCKET, async ({ request }) => {
      removedFiles.push(...((await request.json()) as { prefixes: string[] }).prefixes);
      return HttpResponse.json([]);
    })
  );
  const ids = () => database.rows("properties").map(({ id }) => id);
  return { ...makeInventoryService(database.client), database, removedFiles, ids };
}

/** The rules are tested with the use cases; this is about what they are wired to. */
describe("makeInventoryService", () => {
  it("removes a listing with its files, and refreshes the public pages", async () => {
    const { removeOne, removedFiles, ids } = setUp();
    await removeOne(7);

    expect(ids()).toEqual([8]);
    expect(removedFiles).toEqual(["7/a.jpg", "7/b.jpg"]);
    expect(refreshed).toEqual(["/"]);
  });

  it("removes several", async () => {
    const { removeMany, removedFiles, ids } = setUp();

    expect(await removeMany([7, 8])).toEqual({ deleted: 2, notFound: 0, failed: 0 });
    expect(ids()).toEqual([]);
    expect(removedFiles).toEqual(["7/a.jpg", "7/b.jpg", "8/c.jpg"]);
  });

  it("removes the listing also when Storage refuses", async () => {
    const { removeOne, ids } = setUp();
    server.use(http.delete(BUCKET, () => HttpResponse.json({ message: "storage down" }, { status: 500 })));
    await removeOne(7);

    expect(ids()).toEqual([8]);
    expect(refreshed).toEqual(["/"]);
  });

  it("keeps the files when the database can't delete the row", async () => {
    const { removeOne, database, removedFiles, ids } = setUp();
    database.failNext("delete properties");

    await expect(removeOne(7)).rejects.toMatchObject({ kind: "unavailable", message: "Грешка при изтриване на имот" });
    expect(ids()).toEqual([7, 8]);
    expect(removedFiles).toEqual([]);
    expect(refreshed).toEqual([]);
  });
});
