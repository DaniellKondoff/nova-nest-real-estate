// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createInMemoryListingRecords } from "@/modules/listings/inventory/adapters/in-memory";
import { createRemovalUseCases } from "../removal-use-cases";

/** Listings 1 (two photos), 2 (one photo) and 3 (none). */
function setUp() {
  const { records, files, ...store } = createInMemoryListingRecords({ 1: ["1a", "1b"], 2: ["2a"], 3: [] });
  let refreshed = 0;
  const useCases = createRemovalUseCases({ records, files, pages: { revalidate: () => void refreshed++ } });
  return { ...useCases, ...store, refreshed: () => refreshed };
}

describe("removing one listing", () => {
  it("removes its row and its files, and refreshes the public pages", async () => {
    const { removeOne, ids, fileUrls, refreshed } = setUp();
    await removeOne(1);

    expect(ids()).toEqual([2, 3]);
    expect(fileUrls()).toEqual(["2a"]);
    expect(refreshed()).toBe(1);
  });

  it("says when it isn't there", async () => {
    const { removeOne, refreshed } = setUp();

    await expect(removeOne(99)).rejects.toMatchObject({ kind: "not-found", message: "Имотът не е намерен" });
    expect(refreshed()).toBe(0);
  });

  it.each([
    ["the photos can't be looked up", "urls", "unavailable", "Грешка при изтриване на имот"],
    ["Storage refuses", "files", "storage", "Грешка при изтриване на снимките от хранилището"],
  ] as const)("changes nothing when %s", async (_, step, kind, message) => {
    const { removeOne, breakStep, ids, fileUrls, refreshed } = setUp();
    breakStep(step, 1);

    await expect(removeOne(1)).rejects.toMatchObject({ kind, message, cause: { message: `${step} of 1: no connection` } });
    expect(ids()).toEqual([1, 2, 3]);
    expect(fileUrls()).toEqual(["1a", "1b", "2a"]);
    expect(refreshed()).toBe(0);
  });

  it("quirk: leaves the listing without its files when its row can't be deleted", async () => {
    const { removeOne, breakStep, ids, fileUrls, refreshed } = setUp();
    breakStep("row", 1);

    await expect(removeOne(1)).rejects.toMatchObject({ kind: "unavailable", message: "Грешка при изтриване на имот" });
    expect(ids()).toEqual([1, 2, 3]);
    expect(fileUrls()).toEqual(["2a"]);
    expect(refreshed()).toBe(0);
  });
});

describe("removing several listings", () => {
  it("removes them all and refreshes the public pages once", async () => {
    const { removeMany, ids, fileUrls, refreshed } = setUp();

    expect(await removeMany([1, 3])).toEqual({ requested: 2, deleted: 2 });
    expect(ids()).toEqual([2]);
    expect(fileUrls()).toEqual(["2a"]);
    expect(refreshed()).toBe(1);
  });

  it.each(["urls", "files", "row"] as const)("goes on when one fails (%s)", async (step) => {
    const { removeMany, breakStep, ids, refreshed } = setUp();
    breakStep(step, 1);

    expect(await removeMany([1, 2, 3])).toEqual({ requested: 3, deleted: 2 });
    expect(ids()).toEqual([1]);
    expect(refreshed()).toBe(1);
  });

  it("doesn't refresh the public pages when none could be removed", async () => {
    const { removeMany, breakStep, refreshed } = setUp();
    breakStep("files", 2);

    expect(await removeMany([2])).toEqual({ requested: 1, deleted: 0 });
    expect(refreshed()).toBe(0);
  });

  it("quirk: counts ids that aren't there, and repeated ones, as deleted", async () => {
    const { removeMany } = setUp();

    expect(await removeMany([1, 1, 99])).toEqual({ requested: 3, deleted: 3 });
  });
});
