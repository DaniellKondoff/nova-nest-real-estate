// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ListingError } from "@/modules/listings/shared/domain";
import type { PropertyData, PropertyInput } from "../ports.server";
import { createPropertyUseCases } from "../property-use-cases";

const DATA = { title_bg: "Къща", category_id: 4 } as PropertyData;

/** Every port writes what it was asked to a shared journal, so the order shows. Ports named in `failing` reject. */
function setUp(failing: string[] = []) {
  const journal: string[] = [];
  const step = async (name: string, what: string) => {
    journal.push(`${name} ${what}`);
    if (failing.includes(name)) throw new ListingError("unavailable", `${name} failed`);
  };
  const useCases = createPropertyUseCases({
    properties: {
      insert: async (data, createdBy) => {
        await step("insert", `${data.title_bg} by ${createdBy}`);
        return { id: 8 };
      },
      update: async (id, data) => {
        await step("update", `${id} ${data.title_bg}`);
        return { id };
      },
    },
    features: {
      add: (id, ids) => step("add features", `${id}: ${ids}`),
      replace: (id, ids) => step("replace features", `${id}: ${ids}`),
    },
    searchIndex: { sync: (id) => step("sync", `${id}`) },
    pages: { revalidate: () => void journal.push("revalidate") },
    parse: (body) => {
      if (!body) throw new ListingError("validation", "Невалидни данни");
      return body as PropertyInput;
    },
  });
  return { ...useCases, journal };
}

describe("creating a property", () => {
  it("stores it with its features, then syncs the search index and refreshes the public pages", async () => {
    const { create, journal } = setUp();

    expect(await create({ data: DATA, featureIds: [1, 2] }, "admin-1")).toEqual({ id: 8 });
    expect(journal).toEqual(["insert Къща by admin-1", "add features 8: 1,2", "sync 8", "revalidate"]);
  });

  it.each([undefined, []])("touches no features when there are none (%j)", async (featureIds) => {
    const { create, journal } = setUp();
    await create({ data: DATA, featureIds }, "admin-1");

    expect(journal).toEqual(["insert Къща by admin-1", "sync 8", "revalidate"]);
  });

  it("succeeds when the features or the search index fail", async () => {
    const { create, journal } = setUp(["add features", "sync"]);

    expect(await create({ data: DATA, featureIds: [1] }, "admin-1")).toEqual({ id: 8 });
    expect(journal.at(-1)).toBe("revalidate");
  });

  it("does nothing for an invalid request, and stops when the property can't be stored", async () => {
    const { create, journal } = setUp(["insert"]);
    await expect(create(null, "admin-1")).rejects.toMatchObject({ kind: "validation" });
    expect(journal).toEqual([]);

    await expect(create({ data: DATA, featureIds: [1] }, "admin-1")).rejects.toThrow("insert failed");
    expect(journal).toEqual(["insert Къща by admin-1"]);
  });
});

describe("updating a property", () => {
  it("stores it, replaces its features, refreshes the public pages, then syncs the search index", async () => {
    const { update, journal } = setUp();

    expect(await update(7, { data: DATA, featureIds: [1, 2] })).toEqual({ id: 7 });
    expect(journal).toEqual(["update 7 Къща", "replace features 7: 1,2", "revalidate", "sync 7"]);
  });

  it("clears the features for an empty list, and keeps them when the request doesn't mention them", async () => {
    const { update, journal } = setUp();
    await update(7, { data: DATA, featureIds: [] });
    expect(journal).toContain("replace features 7: ");
    journal.length = 0;
    await update(7, { data: DATA });

    expect(journal).toEqual(["update 7 Къща", "revalidate", "sync 7"]);
  });

  it("succeeds when the features or the search index fail", async () => {
    const { update, journal } = setUp(["replace features", "sync"]);

    expect(await update(7, { data: DATA, featureIds: [1] })).toEqual({ id: 7 });
    expect(journal).toContain("revalidate");
  });

  it("does nothing for an invalid request, and stops when the property can't be stored", async () => {
    const { update, journal } = setUp(["update"]);
    await expect(update(7, null)).rejects.toMatchObject({ kind: "validation" });
    expect(journal).toEqual([]);

    await expect(update(7, { data: DATA, featureIds: [1] })).rejects.toThrow("update failed");
    expect(journal).toEqual(["update 7 Къща"]);
  });
});
