import { describe, expect, it } from "vitest";
import { categoryOptions, supabaseListingReader } from "@/modules/listings/inventory/adapters/browser";
import { createInMemoryListingReader, storedListing } from "@/modules/listings/inventory/adapters/in-memory";
import type { ListingReader } from "@/modules/listings/inventory/application";
import { EMPTY_QUERY, type ListingQuery } from "@/modules/listings/inventory/domain";
import { installAdminListingsBackend, listing, photoOf } from "@/test/fakes/admin-listings-backend";

interface Stored {
  id: number;
  title: string;
  address: string;
  categoryId: 1 | 2;
  status: "available" | "sold";
}
interface ReaderUnderTest {
  reader: ListingReader;
  failNext(): void;
}

/** 25 listings, newest first: every fifth one is sold, the oldest one is a house. */
const STORED: Stored[] = Array.from({ length: 25 }, (_, index) => ({
  id: 25 - index,
  title: `Обява ${index + 1}`,
  address: index === 1 ? "бул. Руски 10" : "ул. Бор 3",
  categoryId: index === 24 ? 2 : 1,
  status: index % 5 ? "available" : "sold",
}));

/** What every ListingReader does, so tests on the in-memory one say something about the real one. */
function describeListingReaderContract(name: string, setUp: (stored: Stored[]) => ReaderUnderTest) {
  describe(`${name} listing reader`, () => {
    const find = async (query: Partial<ListingQuery>, reader = setUp(STORED).reader) => {
      const { items, total } = await reader.find({ ...EMPTY_QUERY, ...query });
      return { ids: items.map(({ id }) => id), total };
    };

    it("reads the newest page by page, and how many there are", async () => {
      expect(await find({})).toEqual({ ids: Array.from({ length: 20 }, (_, index) => 25 - index), total: 25 });
      expect(await find({ page: 2 })).toEqual({ ids: [5, 4, 3, 2, 1], total: 25 });
    });

    it("searches in the title and the address, in any case", async () => {
      expect(await find({ search: "ОБЯВА 7" })).toEqual({ ids: [19], total: 1 });
      expect(await find({ search: "руски" })).toEqual({ ids: [24], total: 1 });
      expect(await find({ search: "няма" })).toEqual({ ids: [], total: 0 });
    });

    it.each([",", "(", ")", '"', "\\", "%", "_", "*", ', "5%_\\)'])("searches for %s literally", async (text) => {
      const { reader } = setUp([
        { ...STORED[0], id: 1, title: `А${text}Б` },
        { ...STORED[0], id: 2, title: "АБ" },
      ]);

      expect((await find({ search: `А${text}Б` }, reader)).ids).toEqual([1]);
    });

    it("filters by category and status, also together", async () => {
      expect(await find({ categoryId: 2 })).toEqual({ ids: [1], total: 1 });
      expect(await find({ status: "sold" })).toEqual({ ids: [25, 20, 15, 10, 5], total: 5 });
      expect(await find({ categoryId: 2, status: "sold" })).toEqual({ ids: [], total: 0 });
    });

    it("knows how many there are on a page past the last one", async () => {
      expect(await find({ page: 4 })).toEqual({ ids: [], total: 25 });
      expect(await find({ page: 2, status: "sold" })).toEqual({ ids: [], total: 5 });
      expect(await find({ page: 2, search: "няма" })).toEqual({ ids: [], total: 0 });
    });

    it("rejects a failed query", async () => {
      const { reader, failNext } = setUp(STORED);
      failNext();

      await expect(find({}, reader)).rejects.toMatchObject({
        name: "ListingError",
        kind: "unavailable",
        message: "Грешка при зареждане на имотите",
      });
      expect((await find({}, reader)).total).toBe(25);
    });
  });
}

describeListingReaderContract("Supabase", (stored) => {
  const backend = installAdminListingsBackend({
    listings: stored.map(({ id, title, address, categoryId, status }) =>
      listing(id, title, { address_bg: address, category_id: categoryId, status })
    ),
  });
  return { reader: supabaseListingReader, failNext: () => backend.failNext("list") };
});
describeListingReaderContract("in-memory", (stored) =>
  createInMemoryListingReader(stored.map(({ id, ...values }) => storedListing(id, values)))
);

describe("Supabase listing reader", () => {
  it("reads everything a row shows", async () => {
    const photo = photoOf(1, 11, { is_primary: true });
    installAdminListingsBackend({
      listings: [
        listing(1, "Къща", { category_id: 2, neighborhood_id: 2, price_eur: 1, price_bgn: 2, view_count: 3, status: "rented" }),
      ],
      photos: [photoOf(1, 10), photo],
    });

    expect((await supabaseListingReader.find(EMPTY_QUERY)).items).toEqual([
      {
        id: 1,
        title: "Къща",
        priceEur: 1,
        priceBgn: 2,
        status: "rented",
        viewCount: 3,
        categoryName: "Къща",
        neighborhoodName: "Опълченски",
        thumbnailUrl: photo.url,
      },
    ]);
  });

  it("has no names for a category and a neighborhood that are gone", async () => {
    installAdminListingsBackend({ listings: [listing(1, "Къща", { category_id: 99, neighborhood_id: 99 })] });

    expect((await supabaseListingReader.find(EMPTY_QUERY)).items[0]).toMatchObject({ categoryName: null, neighborhoodName: null });
  });
});

describe("category options", () => {
  it("lists the categories in use, in their own order", async () => {
    installAdminListingsBackend();

    expect(await categoryOptions.list()).toEqual([
      { id: 1, name: "Апартамент" },
      { id: 2, name: "Къща" },
    ]);
  });

  it("rejects when they can't be loaded", async () => {
    installAdminListingsBackend().failNext("categories");

    await expect(categoryOptions.list()).rejects.toThrow();
  });
});
