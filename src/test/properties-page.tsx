import { act, configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent, { PointerEventsCheckLevel } from "@testing-library/user-event";
import { afterEach, beforeEach, expect, vi } from "vitest";
import PropertiesPage from "@/app/admin/properties/page";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import { installAdminListingsBackend, type ListingsSeed } from "./fakes/admin-listings-backend";
import { renderWithRouter } from "./next-router";

/** What the characterisation suites of the admin page "Имоти" share: opening it, using it and reading it. */

/* A full page has some 400 elements. See src/test/property-form.tsx for why hidden elements are not worked out. */
configure({
  defaultHidden: true,
  getElementError: (message) => new Error(message ?? "Not found"),
});

/**
 * The search waits 300 ms and the green box stays for 5 s. The clock runs on by itself, so requests and
 * findBy… work as usual, and passTime() skips ahead.
 */
export function setUpSkippableTime() {
  beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => void vi.useRealTimers());
}
export const passTime = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

export function renderPropertiesPage(seed?: ListingsSeed, params?: string) {
  const backend = installAdminListingsBackend(seed);
  return { backend, ...renderPage(params) };
}

/** Renders the page against a backend that is already there. `params` is the end of its address: "?status=sold". */
export function renderPage(params = "") {
  const { visited, address, goBack } = renderWithRouter(<PropertiesPage />, {
    wrapper: AdminToastProvider,
    start: `/admin/properties/${params}`,
  });
  const user = userEvent.setup({
    delay: null,
    pointerEventsCheck: PointerEventsCheckLevel.Never,
    advanceTimers: vi.advanceTimersByTime,
  });
  return { visited, address, goBack, user };
}
export type User = ReturnType<typeof renderPage>["user"];

/** Opens the page and waits for the first list. */
export async function openPropertiesPage(seed?: ListingsSeed, params?: string) {
  const page = renderPropertiesPage(seed, params);
  await listLoaded();
  return page;
}

export const LOADING = "Зареждане...";
export const listLoaded = () => waitFor(() => expect(screen.queryByText(LOADING)).not.toBeInTheDocument());

/** The listings on the screen, from top to bottom. */
export const listedTitles = () =>
  screen.queryAllByRole("button", { name: /^Редактирай / }).map((button) => button.getAttribute("aria-label")!.slice(11));
export const expectListed = (titles: string[]) => waitFor(() => expect(listedTitles()).toEqual(titles));

export const rowOf = (title: string) =>
  screen.getAllByRole("row").find((row) => within(row).queryByText(title)) as HTMLElement;

/** The text of a listing's cell under a column heading. */
export function cellOf(title: string, column: string) {
  const position = screen.getAllByRole("columnheader").findIndex((heading) => heading.textContent === column);
  return within(rowOf(title)).getAllByRole("cell")[position].textContent;
}

export const heading = () => screen.queryByText("Управление на имоти и обяви");
export const pageSummary = () => screen.queryByText(/^Показани/)?.textContent;
export const expectSummary = (text: string) => waitFor(() => expect(pageSummary()).toBe(text));
export const goToPage = (user: User, name: string) => user.click(screen.getByRole("button", { name }));

export const searchBox = () => screen.getByRole("textbox", { name: "Търсене" });
/** Types a search without waiting for it to start. */
export const typeSearch = (term: string) => fireEvent.change(searchBox(), { target: { value: term } });
export async function searchFor(term: string) {
  typeSearch(term);
  await passTime(300);
}
export const chooseCategory = (user: User, name: string) =>
  user.selectOptions(screen.getByRole("combobox", { name: "Категория" }), name);
export const chooseStatus = (user: User, name: string) =>
  user.selectOptions(screen.getByRole("combobox", { name: "Статус" }), name);

export const checkboxOf = (title: string) => screen.getByRole<HTMLInputElement>("checkbox", { name: `Избери ${title}` });
export const pageCheckbox = () => screen.getByRole<HTMLInputElement>("checkbox", { name: "Избери всички на страницата" });
export async function select(user: User, ...titles: string[]) {
  for (const title of titles) await user.click(checkboxOf(title));
}
export const selectionText = () => screen.queryByText(/^Избрани/)?.textContent;

export const dialog = () => screen.queryByRole("dialog");
export const inDialog = (name: string) => within(screen.getByRole("dialog")).getByRole("button", { name });
export const dialogClosed = () => waitFor(() => expect(dialog()).not.toBeInTheDocument());
export const askToDelete = (user: User, title: string) =>
  user.click(screen.getByRole("button", { name: `Изтрий ${title}` }));
export const askToDeleteSelected = (user: User) => user.click(screen.getByRole("button", { name: "Изтрий избраните" }));

export async function deleteListing(user: User, title: string) {
  await askToDelete(user, title);
  await user.click(inDialog("Изтрий"));
}
export async function deleteSelected(user: User) {
  await askToDeleteSelected(user);
  await user.click(inDialog("Изтрий всички"));
}
