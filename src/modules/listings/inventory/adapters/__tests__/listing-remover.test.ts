import { describe, expect, it } from "vitest";
import { httpListingRemover } from "@/modules/listings/inventory/adapters/http/http-listing-remover";
import { createInMemoryListingRemover } from "@/modules/listings/inventory/adapters/in-memory";
import type { ListingRemover } from "@/modules/listings/inventory/application";
import { installAdminListingsBackend, listing } from "@/test/fakes/admin-listings-backend";

interface RemoverUnderTest {
  remover: ListingRemover;
  /** The ids still there. */
  left(): number[];
  lock(...ids: number[]): void;
}

/** What every ListingRemover does with the listings 1, 2 and 3. */
function describeListingRemoverContract(name: string, setUp: () => RemoverUnderTest) {
  describe(`${name} listing remover`, () => {
    it("deletes one listing", async () => {
      const { remover, left } = setUp();
      await remover.remove(2);

      expect(left()).toEqual([1, 3]);
    });

    it("says why one can't be deleted", async () => {
      const { remover, left, lock } = setUp();
      lock(2);

      await expect(remover.remove(2)).rejects.toThrow("Грешка при изтриване на имот");
      expect(left()).toEqual([1, 2, 3]);
    });

    it("deletes several and says how many", async () => {
      const { remover, left } = setUp();

      expect(await remover.removeMany([1, 3])).toEqual({ message: "Успешно изтрити 2 имота", isComplete: true });
      expect(left()).toEqual([2]);
    });

    it("deletes those it can", async () => {
      const { remover, left, lock } = setUp();
      lock(2);

      expect(await remover.removeMany([1, 2, 3])).toEqual({ message: "Изтрити 2 от 3 имота", isComplete: false });
      expect(left()).toEqual([2]);
    });

    it("rejects when it can't delete any", async () => {
      const { remover, left, lock } = setUp();
      lock(1, 2);

      await expect(remover.removeMany([1, 2])).rejects.toMatchObject({
        name: "ListingError",
        kind: "unavailable",
        message: "Грешка при изтриване на имотите",
      });
      expect(left()).toEqual([1, 2, 3]);
    });
  });
}

function setUpHttp() {
  const backend = installAdminListingsBackend({ listings: [1, 2, 3].map((id) => listing(id, String(id))) });
  return { remover: httpListingRemover, left: () => backend.titles().map(Number), lock: backend.lock, backend };
}

describeListingRemoverContract("HTTP", setUpHttp);
describeListingRemoverContract("in-memory", () => {
  let ids = [1, 2, 3];
  const { remover, lock } = createInMemoryListingRemover((removed) => void (ids = ids.filter((id) => !removed.includes(id))));
  return { remover, lock, left: () => ids };
});

describe("HTTP listing remover", () => {
  it("has its own messages when the server gives none", async () => {
    const { remover, backend } = setUpHttp();
    backend.failNext("bulk", { body: {} });
    await expect(remover.removeMany([1])).rejects.toThrow("Грешка при изтриване на имотите");
    backend.failNext("bulk", { status: 200, body: { deleted: 4 } });

    expect(await remover.removeMany([1])).toEqual({ message: "Успешно изтрити 4 имота", isComplete: true });
  });

  it("isn't complete when some were gone already", async () => {
    const { remover } = setUpHttp();

    expect(await remover.removeMany([1, 99])).toEqual({
      message: "Изтрити 1 от 2 имота (1 вече не съществуват)",
      isComplete: false,
    });
  });

  it("has its own messages when the answer isn't JSON, and keeps the cause for the log", async () => {
    const { remover, backend } = setUpHttp();
    backend.failNext("bulk", { status: 502, body: "<html></html>" });
    await expect(remover.removeMany([1])).rejects.toMatchObject({
      kind: "unavailable",
      message: "Грешка при изтриване на имотите",
      cause: { name: "SyntaxError" },
    });
    backend.failNext("delete", { status: 502, body: "<html></html>" });

    await expect(remover.remove(1)).rejects.toMatchObject({ message: "Грешка при изтриване на имота" });
  });
});
