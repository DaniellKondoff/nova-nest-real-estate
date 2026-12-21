// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  EMPTY_QUERY,
  INVENTORY_MESSAGES,
  NO_FILTERS,
  STATUS_BADGES,
  STATUS_FILTERS,
  changedQuery,
  formatPrice,
  formatViewCount,
  isFiltered,
  isPartOfPage,
  isWholePage,
  pageCount,
  queryFromParams,
  queryToParams,
  removalMessage,
  rowRange,
  selectPage,
  thumbnailOf,
  toggle,
} from "..";

describe("thumbnailOf", () => {
  const photo = (url: string, is_primary: boolean | null = false) => ({ url, is_primary });

  it("is the main photo, else the first one, else the logo", () => {
    expect(thumbnailOf([photo("a"), photo("b", true)])).toBe("b");
    expect(thumbnailOf([photo("a", null), photo("b")])).toBe("a");
    expect(thumbnailOf([])).toBe("/images/logo.png");
    expect(thumbnailOf([photo("")])).toBe("/images/logo.png");
  });
});

describe("changing a query", () => {
  const QUERY = { search: "двор", categoryId: 2, status: "sold", page: 3 } as const;

  it("starts with everything, on the first page", () => {
    expect(EMPTY_QUERY).toEqual({ search: "", categoryId: null, status: null, page: 1 });
  });

  it.each([{ search: "къща" }, { categoryId: null }, { status: "rented" as const }])("goes to the first page for %j", (change) => {
    expect(changedQuery(QUERY, change)).toEqual({ ...QUERY, ...change, page: 1 });
  });

  it("keeps the filters on another page", () => {
    expect(changedQuery(QUERY, { page: 4 })).toEqual({ ...QUERY, page: 4 });
  });

  it("knows whether something is filtered, and how to stop that", () => {
    expect(isFiltered({ ...EMPTY_QUERY, page: 3 })).toBe(false);
    expect(isFiltered({ ...EMPTY_QUERY, search: "двор" })).toBe(true);
    expect(isFiltered({ ...EMPTY_QUERY, categoryId: 2 })).toBe(true);
    expect(isFiltered({ ...EMPTY_QUERY, status: "sold" })).toBe(true);
    expect(changedQuery(QUERY, NO_FILTERS)).toEqual(EMPTY_QUERY);
  });

  it("gives the same query back when nothing changes", () => {
    expect(changedQuery(QUERY, { search: "двор", page: 3 })).toBe(QUERY);
    expect(changedQuery(QUERY, { search: "двор", page: 4 })).not.toBe(QUERY);
  });
});

describe("the query in the address", () => {
  it("leaves out what isn't set", () => {
    expect(queryToParams(EMPTY_QUERY)).toBe("");
    expect(queryToParams({ search: "ул. Бор", categoryId: 2, status: "sold", page: 3 })).toBe(
      "q=%D1%83%D0%BB.+%D0%91%D0%BE%D1%80&category=2&status=sold&page=3"
    );
  });

  it("reads back what it wrote", () => {
    const query = { search: "a, b & 50%", categoryId: 12, status: "under_offer", page: 10 } as const;

    expect(queryFromParams(queryToParams(query))).toEqual(query);
    expect(queryFromParams("")).toEqual(EMPTY_QUERY);
  });

  it.each(["category=abc&status=gone&page=abc", "category=0&page=0", "category=-1&page=-2", "category=1.5&page=2x"])(
    "leaves out what makes no sense (%s)",
    (params) => {
      expect(queryFromParams(params)).toEqual(EMPTY_QUERY);
    }
  );
});

describe("the pages of a query", () => {
  it("has 20 rows per page", () => {
    expect(rowRange(1)).toEqual({ from: 0, to: 19 });
    expect(rowRange(3)).toEqual({ from: 40, to: 59 });
    expect([0, 1, 20, 21, 45].map(pageCount)).toEqual([0, 1, 1, 2, 3]);
  });
});

describe("the selection", () => {
  it("ticks and unticks one listing, or the whole page", () => {
    expect(toggle([1], 2, true)).toEqual([1, 2]);
    expect(toggle([1, 2], 1, false)).toEqual([2]);
    expect(selectPage([1, 2, 3], true)).toEqual([1, 2, 3]);
    expect(selectPage([1, 2, 3], false)).toEqual([]);
  });

  it.each([
    ["nothing", [], [1, 2], false, false],
    ["some", [1], [1, 2], false, true],
    ["all", [2, 1], [1, 2], true, false],
    ["nothing on an empty page", [], [], false, false],
  ])("tells whether %s is ticked", (_, selection, visible, whole, part) => {
    expect(isWholePage(selection, visible)).toBe(whole);
    expect(isPartOfPage(selection, visible)).toBe(part);
  });
});

describe("formatting", () => {
  it("shows the price in euro, else in leva, else a dash", () => {
    const plain = (text: string) => text.replace(/\s/g, " ");
    expect(plain(formatPrice(95000, 185000))).toBe("€95 000");
    expect(plain(formatPrice(null, 185000))).toBe("185 000 лв");
    expect(formatPrice(null, null)).toBe("—");
  });

  it("shows a price of 0", () => {
    expect(formatPrice(0, null)).toBe("€0");
    expect(formatPrice(null, 0)).toMatch(/^0\sлв$/);
  });

  it("shortens large view counts", () => {
    expect([null, 0, 999, 1000, 1500, 1000000, 2500000].map(formatViewCount)).toEqual([
      "0", "0", "999", "1.0K", "1.5K", "1.0M", "2.5M",
    ]);
  });

  it("goes from thousands to millions without a step between", () => {
    expect([999949, 999950].map(formatViewCount)).toEqual(["999.9K", "1.0M"]);
  });
});

describe("the texts", () => {
  it("names a status for one listing and for many", () => {
    expect(STATUS_BADGES).toEqual({
      available: { label: "Наличен", tone: "green" },
      under_offer: { label: "В процес", tone: "yellow" },
      sold: { label: "Продаден", tone: "red" },
      rented: { label: "Отдаден", tone: "blue" },
      archived: { label: "Архивиран", tone: "gray" },
    });
    expect(STATUS_FILTERS.map(({ status, label }) => [status, label])).toEqual([
      ["available", "Налични"],
      ["under_offer", "В процес"],
      ["sold", "Продадени"],
      ["rented", "Отдадени"],
      ["archived", "Архивирани"],
    ]);
  });

  it("counts in its messages", () => {
    expect(INVENTORY_MESSAGES.selected(2)).toBe("Избрани 2 имота");
    expect(INVENTORY_MESSAGES.removeManyQuestion(2)).toBe(
      "Сигурни ли сте, че искате да изтриете 2 имота? Те ще бъдат изтрити завинаги, заедно със снимките им."
    );
  });

  it("sums up a removal of several listings", () => {
    expect(removalMessage({ deleted: 3 })).toBe("Успешно изтрити 3 имота");
    expect(removalMessage({ deleted: 2, failed: 1 })).toBe("Изтрити 2 от 3 имота");
    expect(removalMessage({ deleted: 2, notFound: 2 })).toBe("Изтрити 2 от 4 имота (2 вече не съществуват)");
  });

  it("says what failed", () => {
    expect(INVENTORY_MESSAGES).toMatchObject({
      loadFailed: "Грешка при зареждане на имотите",
      removeManyFailed: "Грешка при изтриване на имотите",
      noListings: "Няма добавени имоти",
    });
  });
});
