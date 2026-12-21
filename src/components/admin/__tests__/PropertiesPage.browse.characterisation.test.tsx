import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  LIST_URL,
  installAdminListingsBackend,
  listing,
  manyListings,
  photoOf,
  positions,
} from "@/test/fakes/admin-listings-backend";
import { holdRequests } from "@/test/hold-requests";
import {
  LOADING,
  cellOf,
  chooseCategory,
  chooseStatus,
  expectListed,
  expectSummary,
  goToPage,
  heading,
  listLoaded,
  listedTitles,
  openPropertiesPage,
  pageSummary,
  passTime,
  renderPage,
  rowOf,
  searchBox,
  searchFor,
  typeSearch,
  setUpSkippableTime,
  type User,
} from "@/test/properties-page";

/*
 * Characterisation tests: what the admin page "Имоти" does today, odd parts included (named "quirk:").
 * They render the real page with the real Supabase client; only the network is a fake. This file is about
 * finding listings, PropertiesPage.remove is about deleting them.
 */

setUpSkippableTime();

const LOAD_ERROR = "Грешка при зареждане на имотите";
const optionsOf = (name: string) =>
  within(screen.getByRole("combobox", { name })).getAllByRole("option").map((option) => option.textContent);
const thumbnailOf = (title: string) => decodeURIComponent(screen.getByAltText<HTMLImageElement>(title).src);

describe("Имоти – the list", () => {
  it("shows its heading while the first list loads", async () => {
    installAdminListingsBackend({ listings: [listing(1, "Къща с двор")] });
    const release = holdRequests("get", LIST_URL);
    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent(LOADING);
    expect(heading()).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(pageSummary()).toBeUndefined();
    release();
    await expectListed(["Къща с двор"]);
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
  });

  it("quirk: writes the heading with a Ukrainian І", async () => {
    await openPropertiesPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("\u0406моти");
  });

  it("lists the newest first", async () => {
    await openPropertiesPage({
      listings: [
        listing(1, "Средна", { created_at: "2026-03-02T00:00:00Z" }),
        listing(2, "Стара", { created_at: "2026-03-01T00:00:00Z" }),
        listing(3, "Нова", { created_at: "2026-03-03T00:00:00Z" }),
      ],
    });

    expect(listedTitles()).toEqual(["Нова", "Средна", "Стара"]);
  });

  it("shows a listing under every column", async () => {
    await openPropertiesPage({
      listings: [
        listing(1, "Къща с двор", { price_eur: 125000, category_id: 2, neighborhood_id: 2, status: "sold", view_count: 7 }),
      ],
    });

    expect(screen.getAllByRole("columnheader").map((column) => column.textContent)).toEqual([
      "", "Снимка", "Заглавие", "Цена", "Категория", "Квартал", "Статус", "Прегледи", "Действия",
    ]);
    expect(rowOf("Къща с двор")).toHaveTextContent(/^Къща с двор€125 000КъщаОпълченскиПродаден7$/);
  });

  it("shows a dash for a missing category and neighborhood", async () => {
    await openPropertiesPage({ listings: [listing(1, "Парцел", { category_id: 99, neighborhood_id: 99 })] });

    expect(cellOf("Парцел", "Категория")).toBe("—");
    expect(cellOf("Парцел", "Квартал")).toBe("—");
  });

  it("shows the price in euro, else in leva, else a dash", async () => {
    await openPropertiesPage({
      listings: [
        listing(1, "Двете", { price_eur: 95000, price_bgn: 185000 }),
        listing(2, "Само лева", { price_eur: null, price_bgn: 185000 }),
        listing(3, "Без цена", { price_eur: null, price_bgn: null }),
      ],
    });

    expect(rowOf("Двете")).toHaveTextContent("€95 000");
    expect(rowOf("Двете")).not.toHaveTextContent("лв");
    expect(rowOf("Само лева")).toHaveTextContent("185 000 лв");
    expect(cellOf("Без цена", "Цена")).toBe("—");
  });

  it("quirk: shows a price of 0 as missing", async () => {
    await openPropertiesPage({ listings: [listing(1, "Безплатно", { price_eur: 0, price_bgn: 0 })] });

    expect(cellOf("Безплатно", "Цена")).toBe("—");
  });

  it("names every status", async () => {
    await openPropertiesPage({
      listings: [
        listing(1, "А", { status: "available" }),
        listing(2, "Б", { status: "under_offer" }),
        listing(3, "В", { status: "sold" }),
        listing(4, "Г", { status: "rented" }),
        listing(5, "Д", { status: "archived" }),
      ],
    });

    expect(["А", "Б", "В", "Г", "Д"].map((title) => cellOf(title, "Статус"))).toEqual([
      "Наличен", "В процес", "Продаден", "Отдаден", "Архивиран",
    ]);
  });

  it("shortens large view counts", async () => {
    const counts = [null, 0, 999, 1000, 1500, 1000000, 2500000];
    await openPropertiesPage({ listings: counts.map((view_count, index) => listing(index + 1, `Имот ${index}`, { view_count })) });

    expect(counts.map((_, index) => cellOf(`Имот ${index}`, "Прегледи"))).toEqual([
      "0", "0", "999", "1.0K", "1.5K", "1.0M", "2.5M",
    ]);
  });

  it('quirk: shows 999 950 views as "1000.0K"', async () => {
    await openPropertiesPage({ listings: [listing(1, "Търсен", { view_count: 999950 })] });

    expect(cellOf("Търсен", "Прегледи")).toBe("1000.0K");
  });

  it("shows the main photo, else the first one, else the logo", async () => {
    const main = photoOf(1, 11, { is_primary: true });
    const first = photoOf(2, 20);
    await openPropertiesPage({
      listings: [listing(1, "С главна"), listing(2, "Без главна"), listing(3, "Без снимки")],
      photos: [photoOf(1, 10), main, first, photoOf(2, 21)],
    });

    expect(thumbnailOf("С главна")).toContain(main.url);
    expect(thumbnailOf("Без главна")).toContain(first.url);
    expect(thumbnailOf("Без снимки")).toContain("/images/logo.png");
  });

  it("says under the filters when the list can't be loaded, and tries again", async () => {
    const backend = installAdminListingsBackend({ listings: [listing(1, "Къща с двор")] });
    backend.failNext("list");
    const { user } = renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(LOAD_ERROR);
    expect(heading()).toBeInTheDocument();
    expect(searchBox()).toBeInTheDocument();
    expect(screen.queryByText("Няма добавени имоти")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Опитай отново" }));

    await expectListed(["Къща с двор"]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("recovers from a failed load with another filter", async () => {
    const backend = installAdminListingsBackend({ listings: [listing(1, "Къща с двор")] });
    backend.failNext("list");
    const { user } = renderPage();
    await screen.findByRole("alert");

    await chooseStatus(user, "Налични");

    await expectListed(["Къща с двор"]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says that there are no listings yet, and offers to add one", async () => {
    const { user, visited } = await openPropertiesPage();

    expect(screen.getByText("Няма добавени имоти")).toBeInTheDocument();
    expect(pageSummary()).toBeUndefined();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const [, ofEmptyList] = screen.getAllByRole("button", { name: "Добави имот" });
    await user.click(ofEmptyList);
    expect(visited).toEqual(["/admin/properties/create"]);
  });
});

describe("Имоти – going to a listing", () => {
  it("opens the edit page of the listing", async () => {
    const { user, visited } = await openPropertiesPage({ listings: [listing(1, "Къща"), listing(42, "Апартамент")] });

    await user.click(screen.getByRole("button", { name: "Редактирай Апартамент" }));

    expect(visited).toEqual(["/admin/properties/42/edit"]);
  });

  it("opens the page for a new listing", async () => {
    const { user, visited } = await openPropertiesPage({ listings: [listing(1, "Къща")] });

    await user.click(screen.getByRole("button", { name: "Добави имот" }));

    expect(visited).toEqual(["/admin/properties/create"]);
  });
});

describe("Имоти – pages", () => {
  it("shows 20 listings per page and moves between pages", async () => {
    const { user } = await openPropertiesPage({ listings: manyListings(45) });
    expect(listedTitles()).toEqual(positions(1, 20));
    expect(pageSummary()).toBe("Показани 1-20 от 45");

    await goToPage(user, "Next page");
    await expectSummary("Показани 21-40 от 45");
    await expectListed(positions(21, 40));

    await goToPage(user, "Page 3");
    await expectListed(positions(41, 45));
    expect(pageSummary()).toBe("Показани 41-45 от 45");
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("goes back to the page before", async () => {
    const { user } = await openPropertiesPage({ listings: manyListings(21) });
    await goToPage(user, "Page 2");
    await expectListed(["Обява 21"]);

    await goToPage(user, "Previous page");

    await expectListed(positions(1, 20));
  });

  it("offers a second page only from the 21st listing on", async () => {
    await openPropertiesPage({ listings: manyListings(20) });

    expect(pageSummary()).toBe("Показани 1-20 от 20");
    expect(screen.queryByRole("button", { name: "Page 2" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("shows that it is loading instead of the old page", async () => {
    const { user } = await openPropertiesPage({ listings: manyListings(21) });
    const release = holdRequests("get", LIST_URL);

    await goToPage(user, "Page 2");

    expect(screen.getByText(LOADING)).toBeInTheDocument();
    expect(listedTitles()).toEqual([]);
    expect(pageSummary()).toBeUndefined();
    release();
    await expectListed(["Обява 21"]);
  });
});

describe("Имоти – search", () => {
  const listings = [
    listing(1, "Тристаен апартамент", { address_bg: "ул. Славянска 3" }),
    listing(2, "Къща с двор", { address_bg: "бул. Руски 10" }),
    listing(3, "Парцел 50% идеална част", { address_bg: "местност Боровец" }),
  ];

  it("finds listings by a part of the title, in any case", async () => {
    await openPropertiesPage({ listings });
    expect(searchBox()).toHaveAttribute("placeholder", "Търсене по заглавие или адрес...");

    await searchFor("АПАРТ");

    await expectListed(["Тристаен апартамент"]);
    expect(pageSummary()).toBe("Показани 1-1 от 1");
  });

  it("finds listings by a part of the address", async () => {
    await openPropertiesPage({ listings });

    await searchFor("руски");

    await expectListed(["Къща с двор"]);
  });

  it("lists everything again when the search is cleared", async () => {
    await openPropertiesPage({ listings });
    await searchFor("руски");
    await expectListed(["Къща с двор"]);

    await searchFor("");

    await expectListed(["Парцел 50% идеална част", "Къща с двор", "Тристаен апартамент"]);
  });

  it("starts 300 ms after the last change", async () => {
    await openPropertiesPage({ listings });
    typeSearch("Къ");
    await passTime(200);
    typeSearch("Къща");
    await passTime(200);
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
    expect(listedTitles()).toHaveLength(3);

    await passTime(100);

    await expectListed(["Къща с двор"]);
  });

  it.each(["ул. Бор, 3", "(до парка)", "50% идеална", 'клуб "Берое"', "А_1", "C:\\"])(
    "takes punctuation literally (%s)",
    async (text) => {
      await openPropertiesPage({
        listings: [listing(1, "Къща с двор"), listing(2, `Имот ${text} в центъра`), listing(3, "Имот ул. Бор А1 50 идеална")],
      });

      await searchFor(text);

      await expectListed([`Имот ${text} в центъра`]);
    }
  );

  it("says when nothing matches, and offers to clear the search and the filters", async () => {
    const { user, address } = await openPropertiesPage({ listings });
    await chooseStatus(user, "Налични");
    await searchFor("няма такъв");
    expect(await screen.findByText("Няма имоти по тези критерии")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Добави имот" })).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Изчисти филтрите" }));

    await waitFor(() => expect(listedTitles()).toHaveLength(3));
    expect(searchBox()).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "Статус" })).toHaveDisplayValue("Всички");
    expect(address()).toBe("/admin/properties/");
  });
});

describe("Имоти – the address", () => {
  const listings = manyListings(24, (position) => ({
    status: position <= 22 ? "sold" : "available",
    category_id: position === 1 ? 2 : 1,
  }));

  it("opens the view of a link", async () => {
    await openPropertiesPage({ listings }, "?q=обява&category=1&status=sold&page=2");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Категория" })).toHaveDisplayValue("Апартамент"));

    expect(listedTitles()).toEqual(["Обява 22"]);
    expect(pageSummary()).toBe("Показани 21-21 от 21");
    expect(searchBox()).toHaveValue("обява");
    expect(screen.getByRole("combobox", { name: "Статус" })).toHaveDisplayValue("Продадени");
  });

  it("follows the search, the filters and the page", async () => {
    const { user, address } = await openPropertiesPage({ listings });
    await chooseStatus(user, "Продадени");
    await searchFor("Обява");
    await listLoaded();
    await goToPage(user, "Page 2");
    await expectListed(positions(21, 22));

    expect(new URLSearchParams(address().split("?")[1]).toString()).toBe(
      new URLSearchParams({ q: "Обява", status: "sold", page: "2" }).toString()
    );
  });

  it("goes back to the view before", async () => {
    const { user, goBack } = await openPropertiesPage({ listings });
    await chooseStatus(user, "Налични");
    await expectListed(positions(23, 24));
    await searchFor("24");
    await expectListed(["Обява 24"]);
    await chooseStatus(user, "Всички");
    await listLoaded();

    goBack();
    expect(screen.getByRole("combobox", { name: "Статус" })).toHaveDisplayValue("Налични");
    await expectListed(["Обява 24"]);

    goBack();
    expect(searchBox()).toHaveValue("");
    await expectListed(positions(1, 20));
  });
});

describe("Имоти – filters", () => {
  const listings = [
    listing(1, "Апартамент, наличен", { category_id: 1, status: "available" }),
    listing(2, "Апартамент, продаден", { category_id: 1, status: "sold" }),
    listing(3, "Къща, налична", { category_id: 2, status: "available" }),
  ];

  it("offers the categories in use, in their own order, and every status", async () => {
    await openPropertiesPage({ listings });

    await waitFor(() => expect(optionsOf("Категория")).toEqual(["Всички категории", "Апартамент", "Къща"]));
    expect(optionsOf("Статус")).toEqual(["Всички", "Налични", "В процес", "Продадени", "Отдадени", "Архивирани"]);
  });

  it("lists the properties of a category, and all of them again", async () => {
    const { user } = await openPropertiesPage({ listings });
    await chooseCategory(user, "Къща");
    await expectListed(["Къща, налична"]);

    await chooseCategory(user, "Всички категории");

    await expectListed(["Къща, налична", "Апартамент, продаден", "Апартамент, наличен"]);
  });

  it.each([
    ["Налични", "available"],
    ["В процес", "under_offer"],
    ["Продадени", "sold"],
    ["Отдадени", "rented"],
    ["Архивирани", "archived"],
  ] as const)("lists only the properties with status %s", async (option, status) => {
    const all = (["available", "under_offer", "sold", "rented", "archived"] as const).map((value, index) =>
      listing(index + 1, value, { status: value })
    );
    const { user } = await openPropertiesPage({ listings: all });

    await chooseStatus(user, option);

    await expectListed([status]);
  });

  it("lists every status again", async () => {
    const { user } = await openPropertiesPage({ listings });
    await chooseStatus(user, "Продадени");
    await expectListed(["Апартамент, продаден"]);

    await chooseStatus(user, "Всички");

    await waitFor(() => expect(listedTitles()).toHaveLength(3));
  });

  it("combines the search and both filters", async () => {
    const { user } = await openPropertiesPage({ listings });

    await chooseCategory(user, "Апартамент");
    await chooseStatus(user, "Налични");
    await expectListed(["Апартамент, наличен"]);
    await searchFor("продаден");

    expect(await screen.findByText("Няма имоти по тези критерии")).toBeInTheDocument();
  });

  it("still lists the properties when the categories can't be loaded", async () => {
    const backend = installAdminListingsBackend({ listings });
    backend.failNext("categories");
    renderPage();
    await waitFor(() => expect(listedTitles()).toHaveLength(3));

    expect(optionsOf("Категория")).toEqual(["Всички категории"]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each<[string, (user: User) => Promise<void>]>([
    ["status", (user) => chooseStatus(user, "Продадени")],
    ["category", (user) => chooseCategory(user, "Къща")],
    ["search", () => searchFor("Лозенец")],
  ])("starts at the first page when the %s changes", async (_, change) => {
    const { user } = await openPropertiesPage({
      listings: manyListings(24, (position) =>
        position <= 3 ? { status: "sold", category_id: 2, address_bg: "Лозенец" } : { category_id: 1 }
      ),
    });
    await goToPage(user, "Page 2");
    await expectListed(positions(21, 24));

    await change(user);

    await expectListed(positions(1, 3));
    expect(pageSummary()).toBe("Показани 1-3 от 3");
  });

  it("ignores an older answer that arrives late", async () => {
    const { user } = await openPropertiesPage({ listings });
    const release = holdRequests("get", LIST_URL, { once: true });
    await chooseStatus(user, "Продадени");
    await chooseStatus(user, "Налични");
    await expectListed(["Къща, налична", "Апартамент, наличен"]);

    release();
    await passTime(100);

    expect(listedTitles()).toEqual(["Къща, налична", "Апартамент, наличен"]);
  });
});
