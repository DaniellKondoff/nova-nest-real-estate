import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BULK_DELETE_URL,
  DELETE_URL,
  listing,
  manyListings,
  photoOf,
  positions,
} from "@/test/fakes/admin-listings-backend";
import { holdRequests } from "@/test/hold-requests";
import {
  askToDelete,
  askToDeleteSelected,
  checkboxOf,
  chooseCategory,
  chooseStatus,
  deleteListing,
  deleteSelected,
  dialog,
  dialogClosed,
  expectListed,
  goToPage,
  inDialog,
  listLoaded,
  listedTitles,
  openPropertiesPage,
  pageCheckbox,
  pageSummary,
  searchFor,
  select,
  selectionText,
  setUpSkippableTime,
  type User,
} from "@/test/properties-page";

/*
 * Characterisation tests: how the admin page "Имоти" selects and deletes listings today, odd parts included
 * (named "quirk:"). See PropertiesPage.browse for the rest of the page.
 */

setUpSkippableTime();

const THREE = [listing(1, "Трета"), listing(2, "Втора"), listing(3, "Първа")];
const expectSuccess = async (text: string) => expect(await screen.findByText(text)).toBeInTheDocument();

describe("Имоти – deleting one listing", () => {
  it("asks first", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    expect(dialog()).not.toBeInTheDocument();

    await askToDelete(user, "Втора");

    expect(screen.getByRole("dialog", { name: "Изтриване на имот" })).toHaveTextContent(
      'Сигурни ли сте, че искате да изтриете "Втора"? Това действие не може да бъде отменено.'
    );
    expect(backend.titles()).toHaveLength(3);
  });

  it.each<[string, (user: User) => Promise<void>]>([
    ["Отказ", (user) => user.click(inDialog("Отказ"))],
    ["Escape", (user) => user.keyboard("{Escape}")],
    ["a click beside the dialog", (user) => user.click(dialog()!.parentElement!)],
  ])("keeps the listing on %s", async (_, cancel) => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    await askToDelete(user, "Втора");

    await cancel(user);

    await dialogClosed();
    expect(listedTitles()).toEqual(["Първа", "Втора", "Трета"]);
    expect(backend.titles()).toHaveLength(3);
  });

  it("removes the listing with its photos and their files", async () => {
    const [mine, other] = [photoOf(2, 20), photoOf(3, 30)];
    const { user, backend } = await openPropertiesPage({ listings: THREE, photos: [mine, other] });

    await deleteListing(user, "Втора");

    await dialogClosed();
    expect(listedTitles()).toEqual(["Първа", "Трета"]);
    expect(pageSummary()).toBe("Показани 1-2 от 2");
    expect(backend.titles()).toEqual(["Трета", "Първа"]);
    expect(backend.photosOf(2)).toEqual([]);
    expect([backend.hasFile(mine.url), backend.hasFile(other.url)]).toEqual([false, true]);
  });

  it("can't be cancelled or repeated while it runs", async () => {
    const { user } = await openPropertiesPage({ listings: THREE });
    const release = holdRequests("delete", DELETE_URL);
    await deleteListing(user, "Втора");

    expect(inDialog("Отказ")).toBeDisabled();
    expect(inDialog("Изтрий")).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(dialog()).toBeInTheDocument();
    release();
    await dialogClosed();
    await askToDelete(user, "Първа");
    expect(inDialog("Изтрий")).toBeEnabled();
  });

  it("says so when it is done", async () => {
    const { user } = await openPropertiesPage({ listings: THREE });

    await deleteListing(user, "Втора");

    await expectSuccess("Имотът е изтрит успешно");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("moves the next listing up from the next page", async () => {
    const { user } = await openPropertiesPage({ listings: manyListings(22) });

    await deleteListing(user, "Обява 5");

    await expectListed(positions(1, 21).filter((title) => title !== "Обява 5"));
    expect(pageSummary()).toBe("Показани 1-20 от 21");
  });

  it("goes to the page before after the last listing of a page", async () => {
    const { user } = await openPropertiesPage({ listings: manyListings(21) });
    await goToPage(user, "Page 2");
    await expectListed(["Обява 21"]);

    await deleteListing(user, "Обява 21");

    await expectListed(positions(1, 20));
    expect(pageSummary()).toBe("Показани 1-20 от 20");
  });

  it("shows the server's message and lets the admin try again", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    backend.failNext("delete", { body: { error: "Имотът е заключен" } });
    await deleteListing(user, "Втора");

    expect(await screen.findByRole("alert")).toHaveTextContent("Имотът е заключен");
    expect(inDialog("Изтрий")).toBeEnabled();
    expect(listedTitles()).toHaveLength(3);
    await user.click(inDialog("Изтрий"));
    await expectListed(["Първа", "Трета"]);
  });

  it("has its own message when the server gives none", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    backend.failNext("delete", { body: {} });

    await deleteListing(user, "Втора");

    expect((await screen.findByRole("alert")).textContent).toBe("Грешка при изтриване на имота");
  });

  it("has its own message when the answer isn't JSON", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    backend.failNext("delete", { status: 502, body: "<html>Bad gateway</html>" });

    await deleteListing(user, "Втора");

    expect((await screen.findByRole("alert")).textContent).toBe("Грешка при изтриване на имота");
  });
});

describe("Имоти – selecting listings", () => {
  it("counts the selected listings", async () => {
    const { user } = await openPropertiesPage({ listings: THREE });
    expect(selectionText()).toBeUndefined();

    await select(user, "Първа", "Трета");
    expect(selectionText()).toBe("Избрани 2 имота");
    expect(["Първа", "Втора", "Трета"].map((title) => checkboxOf(title).checked)).toEqual([true, false, true]);

    await select(user, "Първа");
    expect(selectionText()).toBe("Избрани 1 имота");
    expect(["Първа", "Втора", "Трета"].map((title) => checkboxOf(title).checked)).toEqual([false, false, true]);
  });

  it("selects and deselects the whole page", async () => {
    const { user } = await openPropertiesPage({ listings: manyListings(21) });

    await user.click(pageCheckbox());
    expect(selectionText()).toBe("Избрани 20 имота");
    expect(checkboxOf("Обява 20")).toBeChecked();

    await user.click(pageCheckbox());
    expect(selectionText()).toBeUndefined();
    expect(checkboxOf("Обява 20")).not.toBeChecked();
  });

  it("marks the page checkbox as none, some or all", async () => {
    const { user } = await openPropertiesPage({ listings: THREE });
    const state = () => [pageCheckbox().checked, pageCheckbox().indeterminate];
    expect(state()).toEqual([false, false]);

    await select(user, "Първа");
    expect(state()).toEqual([false, true]);

    await select(user, "Втора", "Трета");
    expect(state()).toEqual([true, false]);
  });

  it("drops the selection on Отмени избора", async () => {
    const { user } = await openPropertiesPage({ listings: THREE });
    await select(user, "Първа");

    await user.click(screen.getByRole("button", { name: "Отмени избора" }));

    expect(selectionText()).toBeUndefined();
    expect(checkboxOf("Първа")).not.toBeChecked();
  });

  it.each<[string, (user: User) => Promise<void>]>([
    ["page", (user) => goToPage(user, "Page 2")],
    ["category", (user) => chooseCategory(user, "Апартамент")],
    ["status", (user) => chooseStatus(user, "Налични")],
    ["search", () => searchFor("Обява")],
  ])("drops the selection when the %s changes", async (_, change) => {
    const { user } = await openPropertiesPage({ listings: manyListings(21) });
    await select(user, "Обява 1");

    await change(user);

    await waitFor(() => expect(selectionText()).toBeUndefined());
    await listLoaded();
    expect(pageCheckbox()).not.toBeChecked();
  });

  it("no longer counts a selected listing that was deleted on its own", async () => {
    const { user } = await openPropertiesPage({ listings: THREE });
    await select(user, "Първа", "Втора");

    await deleteListing(user, "Втора");

    await dialogClosed();
    expect(selectionText()).toBe("Избрани 1 имота");
    expect(checkboxOf("Първа")).toBeChecked();
    await deleteSelected(user);
    await expectSuccess("Успешно изтрити 1 имота");
  });
});

describe("Имоти – deleting the selected listings", () => {
  it("asks first, and says that they go for good with their photos", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    await select(user, "Първа", "Втора");

    await askToDeleteSelected(user);

    expect(screen.getByRole("dialog", { name: "Изтриване на имоти" })).toHaveTextContent(
      "Сигурни ли сте, че искате да изтриете 2 имота? Те ще бъдат изтрити завинаги, заедно със снимките им."
    );
    expect(backend.titles()).toHaveLength(3);
  });

  it("keeps the listings and the selection on Отказ", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    await select(user, "Първа", "Втора");
    await askToDeleteSelected(user);

    await user.click(inDialog("Отказ"));

    await dialogClosed();
    expect(selectionText()).toBe("Избрани 2 имота");
    expect(backend.titles()).toHaveLength(3);
  });

  it("deletes them, says so and loads the same page of the list again", async () => {
    const { user, backend } = await openPropertiesPage({ listings: manyListings(24), photos: [photoOf(24, 1)] });
    await select(user, "Обява 1", "Обява 2", "Обява 3");

    await deleteSelected(user);

    await expectSuccess("Успешно изтрити 3 имота");
    await dialogClosed();
    await expectListed(positions(4, 23));
    expect(pageSummary()).toBe("Показани 1-20 от 21");
    expect(selectionText()).toBeUndefined();
    expect(backend.titles()).toHaveLength(21);
    expect(backend.photosOf(24)).toEqual([]);
  });

  it("keeps the search and the page", async () => {
    const { user } = await openPropertiesPage({
      listings: manyListings(24, (position) => ({ address_bg: position === 1 ? "Лозенец" : "Център" })),
    });
    await searchFor("център");
    await listLoaded();
    await goToPage(user, "Page 2");
    await expectListed(["Обява 22", "Обява 23", "Обява 24"]);
    await select(user, "Обява 23");

    await deleteSelected(user);

    await expectListed(["Обява 22", "Обява 24"]);
    expect(pageSummary()).toBe("Показани 21-22 от 22");
  });

  it("keeps the filters", async () => {
    const { user } = await openPropertiesPage({
      listings: [
        listing(1, "Продадена къща", { category_id: 2, status: "sold" }),
        listing(2, "Нов апартамент", { category_id: 1, status: "available" }),
        listing(3, "Продаден апартамент", { category_id: 1, status: "sold" }),
        listing(4, "Стар апартамент", { category_id: 1, status: "sold" }),
      ],
    });
    await chooseStatus(user, "Продадени");
    await chooseCategory(user, "Апартамент");
    await expectListed(["Стар апартамент", "Продаден апартамент"]);
    await select(user, "Стар апартамент");

    await deleteSelected(user);

    await expectListed(["Продаден апартамент"]);
  });

  it("can't be cancelled while it runs", async () => {
    const { user } = await openPropertiesPage({ listings: THREE });
    const release = holdRequests("post", BULK_DELETE_URL);
    await select(user, "Първа");
    await deleteSelected(user);

    expect(inDialog("Отказ")).toBeDisabled();
    expect(inDialog("Изтрий всички")).toBeDisabled();
    release();
    await dialogClosed();
    await select(user, "Втора");
    await askToDeleteSelected(user);
    expect(inDialog("Изтрий всички")).toBeEnabled();
  });

  it("warns when only some could be deleted, and shows the rest", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    backend.lock(2);
    await user.click(pageCheckbox());

    await deleteSelected(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Изтрити 2 от 3 имота");
    await expectListed(["Втора"]);
    expect(selectionText()).toBeUndefined();
  });

  it("says when some were gone already", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    backend.removeBehindTheScenes(2);
    await select(user, "Първа", "Втора");

    await deleteSelected(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Изтрити 1 от 2 имота (1 вече не съществуват)");
    await expectListed(["Трета"]);
  });

  it("shows the server's message when none could be deleted, and keeps the selection", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    backend.lock(2, 3);
    await select(user, "Първа", "Втора");

    await deleteSelected(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Грешка при изтриване на имотите");
    expect(inDialog("Изтрий всички")).toBeEnabled();
    expect(selectionText()).toBe("Избрани 2 имота");
    expect(listedTitles()).toHaveLength(3);
  });

  it("shows another message of the server", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    backend.failNext("bulk", { status: 403, body: { error: "Нямате администраторски права" } });
    await select(user, "Първа");

    await deleteSelected(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Нямате администраторски права");
  });

  it("has its own messages when the server gives none", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    await select(user, "Първа");
    backend.failNext("bulk", { body: {} });
    await deleteSelected(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("Грешка при изтриване на имотите");

    backend.failNext("bulk", { status: 200, body: { deleted: 4 } });
    await user.click(inDialog("Изтрий всички"));

    await expectSuccess("Успешно изтрити 4 имота");
  });

  it("has its own message when the answer isn't JSON", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    backend.failNext("bulk", { status: 502, body: "<html>Bad gateway</html>" });
    await select(user, "Първа");

    await deleteSelected(user);

    expect((await screen.findByRole("alert")).textContent).toBe("Грешка при изтриване на имотите");
  });

  it("says when the list can't be loaded again", async () => {
    const { user, backend } = await openPropertiesPage({ listings: THREE });
    await select(user, "Първа");
    backend.failNext("list");

    await deleteSelected(user);

    await expectSuccess("Успешно изтрити 1 имота");
    expect(await screen.findByRole("alert")).toHaveTextContent("Грешка при зареждане на имотите");
    expect(backend.titles()).toEqual(["Трета", "Втора"]);
  });
});
