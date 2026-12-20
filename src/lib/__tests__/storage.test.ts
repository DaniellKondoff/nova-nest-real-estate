import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deletePropertyImage, deletePropertyImagesByUrls, getImageUrl, storePropertyImage, uploadPropertyImage } from "@/lib/storage";
import { server } from "@/test/msw-server";

const BUCKET_API = "http://database.test/storage/v1/object/property-images";
const PUBLIC = "http://database.test/storage/v1/object/public/property-images";

/** The Storage bucket: what was uploaded and removed, and with which key. With `down` it refuses everything. */
function installBucket({ down = false } = {}) {
  const uploaded: string[] = [];
  const removed: string[][] = [];
  const keys: (string | null)[] = [];
  const refused = () => HttpResponse.json({ message: "storage down" }, { status: 500 });
  server.use(
    http.post(`${BUCKET_API}/*`, ({ request }) => {
      if (down) return refused();
      const path = new URL(request.url).pathname.split("/property-images/")[1];
      uploaded.push(path);
      return HttpResponse.json({ Key: path, Id: path });
    }),
    http.delete(BUCKET_API, async ({ request }) => {
      keys.push(request.headers.get("apikey"));
      if (down) return refused();
      removed.push(((await request.json()) as { prefixes: string[] }).prefixes);
      return HttpResponse.json([]);
    })
  );
  return { uploaded, removed, keys };
}

const file = (name: string, type = "image/jpeg") => new File(["x"], name, { type });

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  return () => vi.unstubAllEnvs();
});

describe("uploading a property image", () => {
  it("stores it under the property with its own extension, and answers its path and public address", async () => {
    const { uploaded } = installBucket();
    const image = await uploadPropertyImage(7, file("hol.png", "image/png"));

    expect(image.path).toMatch(/^7\/\d+-[a-z0-9]+\.png$/);
    expect(uploaded).toEqual([image.path]);
    expect(image.url).toBe(`${PUBLIC}/${image.path}`);
    expect(getImageUrl(image.path)).toBe(image.url);
  });

  it("names a WebP image .webp whatever its file name says, and uses .jpg when the name has no extension to offer", async () => {
    installBucket();

    expect((await storePropertyImage(7, file("hol.jpg", "image/webp"))).path).toMatch(/\.webp$/);
    expect((await storePropertyImage(7, file("hol."))).path).toMatch(/\.jpg$/);
  });

  it("refuses a file that is no image, and uploads nothing", async () => {
    const { uploaded } = installBucket();

    await expect(uploadPropertyImage(7, file("plan.pdf", "application/pdf"))).rejects.toThrow("Невалиден тип на файл");
    expect(uploaded).toEqual([]);
  });

  it("says when the upload fails", async () => {
    installBucket({ down: true });

    await expect(uploadPropertyImage(7, file("hol.jpg"))).rejects.toThrow("Качването на изображение неуспешно. Опитайте отново.");
  });
});

describe("removing property images", () => {
  it("removes one by its path, or says that it failed", async () => {
    const { removed } = installBucket();
    await deletePropertyImage("7/a.jpg");
    expect(removed).toEqual([["7/a.jpg"]]);
    installBucket({ down: true });

    await expect(deletePropertyImage("7/a.jpg")).rejects.toThrow("Изтриването на изображение неуспешно.");
  });

  it("removes several by their public addresses, with the service key", async () => {
    const { removed, keys } = installBucket();
    await deletePropertyImagesByUrls([`${PUBLIC}/7/a.jpg`, "https://img.novanest.bg/property-images/7/b.webp?v=2"]);

    expect(removed).toEqual([["7/a.jpg", "7/b.webp"]]);
    expect(keys).toEqual(["service-key"]);
  });

  it("skips addresses of other places, and asks nothing when none is left", async () => {
    const { removed } = installBucket();
    await deletePropertyImagesByUrls(["https://example.com/a.jpg", "no address", `${PUBLIC}/7/a.jpg`]);
    await deletePropertyImagesByUrls(["https://example.com/a.jpg", "no address"]);
    await deletePropertyImagesByUrls([]);

    expect(removed).toEqual([["7/a.jpg"]]);
  });

  it("says when removing several fails", async () => {
    installBucket({ down: true });

    await expect(deletePropertyImagesByUrls([`${PUBLIC}/7/a.jpg`])).rejects.toThrow("Изтриването на изображенията от хранилището неуспешно.");
  });
});
