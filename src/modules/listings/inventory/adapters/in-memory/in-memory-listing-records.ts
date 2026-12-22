import type { ListingPhotoFiles, ListingRecords } from "@/modules/listings/inventory/application/ports.server";

type Step = "urls" | "files" | "row";

/** Listing rows and their photo files for unit tests: `{ 7: ["a.jpg"] }` is listing 7 with one photo. */
export function createInMemoryListingRecords(stored: Record<number, string[]>) {
  const rows = new Map(Object.entries(stored).map(([id, urls]) => [Number(id), urls]));
  const present = new Set(Object.values(stored).flat());
  const broken = new Set<string>();

  const run = (step: Step, id: number) => {
    if (broken.has(`${step} ${id}`)) throw new Error(`${step} of ${id}: no connection`);
  };

  const records: ListingRecords = {
    exists: async (id) => rows.has(id),
    async delete(id) {
      run("row", id);
      rows.delete(id);
    },
  };
  const files: ListingPhotoFiles = {
    async urlsOf(id) {
      run("urls", id);
      return rows.get(id) ?? [];
    },
    async remove(urls) {
      for (const [id, own] of Object.entries(stored)) if (own.some((url) => urls.includes(url))) run("files", Number(id));
      urls.forEach((url) => present.delete(url));
    },
  };
  return {
    records,
    files,
    /** The ids of the listings that are left. */
    ids: () => [...rows.keys()],
    /** The files that are left. */
    fileUrls: () => [...present],
    /** This step of removing this listing fails from now on. */
    breakStep: (step: Step, id: number) => void broken.add(`${step} ${id}`),
  };
}
