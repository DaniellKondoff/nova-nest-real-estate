/**
 * Characterisation tests for the "Категории" admin screen.
 *
 * They pin down today's behaviour so the screen can be refactored safely.
 * Rules (see the refactoring plan):
 * - talk to the screen only as an admin would: roles, labels and visible Bulgarian text;
 * - the only fake is the HTTP backend (/api/admin/categories), checked by its stored state;
 * - no CSS classes, test ids, internal state, hooks or module mocks.
 * Tests named "quirk:" record current behaviour that we may change on purpose later.
 */
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import CategoriesManager from "@/components/admin/CategoriesManager";
import { category, installCategoriesBackend, type StoredCategory } from "@/test/fakes/categories-backend";
import { holdRequests } from "@/test/hold-requests";

const APARTMENTS = category({
  id: 1,
  name_bg: "Апартаменти",
  name_en: "Apartments",
  slug: "apartamenti",
  icon: "home",
  sort_order: 2,
  created_at: "2026-01-01T00:00:00Z",
});
const HOUSES = category({
  id: 2,
  name_bg: "Къщи",
  name_en: "Houses",
  slug: "kashti",
  sort_order: 1,
  created_at: "2026-01-02T00:00:00Z",
});
const PLOTS = category({
  id: 3,
  name_bg: "Парцели",
  slug: "partseli",
  is_active: false,
  sort_order: 2,
  created_at: "2026-01-03T00:00:00Z",
});
const ALL = [APARTMENTS, HOUSES, PLOTS];

const NAME = "Име (български) *";
const NAME_EN = "Име (английски)";
const SLUG = "Slug *";
const ICON = "Икона (Lucide)";
const ACTIVE = "Активна категория";

const NAME_REQUIRED = "Българското име е задължително";
const NAME_TOO_LONG = "Българското име не може да бъде повече от 50 символа";
const SLUG_REQUIRED = "Slug е задължителен";
const SLUG_INVALID = "Slug може да съдържа само малки букви, цифри и тирета";
const ADDRESS_CHANGES = "Нов slug сменя публичния адрес на страницата и старите връзки към нея спират да работят.";

/** user-event waits for a timer between steps, about 15 ms each on Windows. The screen has no timing of its own, so skip it. */
const setupUser = () => userEvent.setup({ delay: null });
type User = ReturnType<typeof setupUser>;

async function renderScreen(seed: StoredCategory[] = ALL, options?: { usedIds?: number[] }) {
  const backend = installCategoriesBackend(seed, options);
  const user = setupUser();
  renderManager();
  await waitForList();
  return { backend, user };
}

/** The admin layout shows the error messages, so the screen needs its provider. */
const renderManager = () => render(<CategoriesManager />, { wrapper: AdminToastProvider });

const expectError = async (message: string) =>
  expect((await screen.findByRole("alert")).textContent).toBe(message);

/** Names of the listed categories, top to bottom. */
function listedNames(): string[] {
  return screen
    .queryAllByRole("button", { name: /^Редактирай / })
    .map((button) => button.getAttribute("aria-label")!.replace(/^Редактирай /, ""));
}

const rowOf = (name: string) =>
  screen.getAllByRole("row").find((row) => within(row).queryByText(name, { exact: true }))!;

const waitForList = () => screen.findByRole("table");

const createForm = () => screen.queryByRole("heading", { name: "Нова категория" });
const editForm = () => screen.queryByRole("heading", { name: "Редактиране на категория" });

async function openCreateForm(user: User) {
  await user.click(screen.getByRole("button", { name: "Добави категория" }));
}

const openEditForm = (user: User, name: string) =>
  user.click(screen.getByRole("button", { name: `Редактирай ${name}` }));

/** Replaces a field's text: selects it all and types over it, or only clears it when the new text is empty. */
async function fill(user: User, label: string, value: string) {
  const field = screen.getByLabelText<HTMLInputElement>(label);
  if (!value) return user.clear(field);
  await user.type(field, value, { initialSelectionStart: 0, initialSelectionEnd: field.value.length });
}

/** Like fill, but pastes, because typing long text key by key is slow. */
async function pasteInto(user: User, label: string, value: string) {
  await user.clear(screen.getByLabelText(label));
  await user.paste(value);
}

async function fillNameAndSlug(user: User, name: string, slug: string) {
  await fill(user, NAME, name);
  await fill(user, SLUG, slug);
}

const submitNew = (user: User) => user.click(screen.getByRole("button", { name: "Създай категория" }));
const submitChanges = (user: User) => user.click(screen.getByRole("button", { name: "Запази промените" }));
const cancelForm = (user: User) => user.click(screen.getByRole("button", { name: "Отказ" }));

const toggle = (user: User, name: string, shown: "Активна" | "Неактивна") =>
  user.click(within(rowOf(name)).getByRole("button", { name: shown }));

const waitForStatus = (name: string, shown: "Активна" | "Неактивна") =>
  waitFor(() => expect(within(rowOf(name)).getByRole("button", { name: shown })).toBeInTheDocument());

async function confirmDelete(user: User, name: string) {
  await user.click(screen.getByRole("button", { name: `Изтрий ${name}` }));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Изтрий" }));
}

describe("CategoriesManager – loading and list", () => {
  it("shows a loading message until the list arrives", async () => {
    installCategoriesBackend(ALL);
    renderManager();
    expect(screen.getByText("Зареждане...")).toBeInTheDocument();
    await waitForList();

    expect(screen.queryByText("Зареждане...")).not.toBeInTheDocument();
  });

  it("lists categories in server order with their details", async () => {
    await renderScreen();

    expect(listedNames()).toEqual(["Къщи", "Апартаменти", "Парцели"]);
    const apartments = within(rowOf("Апартаменти"));
    expect(apartments.getByText("Apartments")).toBeInTheDocument();
    expect(apartments.getByText("apartamenti")).toBeInTheDocument();
    expect(apartments.getByText("home")).toBeInTheDocument();
    expect(apartments.getByRole("button", { name: "Активна" })).toBeInTheDocument();
    expect(within(rowOf("Парцели")).getByRole("button", { name: "Неактивна" })).toBeInTheDocument();
  });

  it("shows the screen title and names every column of the table", async () => {
    await renderScreen();

    expect(screen.getByRole("heading", { name: "Категории имоти" })).toBeInTheDocument();
    expect(screen.getByText("Управление на категории за имоти")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Икона",
      "Име (български)",
      "Име (английски)",
      "Slug",
      "Статус",
      "Действия",
    ]);
  });

  it("shows a dash for a missing icon and a missing English name", async () => {
    await renderScreen();

    expect(within(rowOf("Апартаменти")).queryByText("—")).not.toBeInTheDocument();
    expect(within(rowOf("Къщи")).getAllByText("—")).toHaveLength(1);
    expect(within(rowOf("Парцели")).getAllByText("—")).toHaveLength(2);
  });

  it("says there are no categories when the list is empty", async () => {
    await renderScreen([]);

    expect(screen.getByText("Няма създадени категории")).toBeInTheDocument();
  });

  it("a failed load shows the error above the empty list", async () => {
    const backend = installCategoriesBackend(ALL);
    backend.failNext("GET", 500);
    renderManager();

    expect(await screen.findByText("Няма създадени категории")).toBeInTheDocument();
    await expectError("Грешка");
  });

  it("a reload keeps the list and an open form on the screen", async () => {
    const { user, backend } = await renderScreen();
    const releaseList = backend.holdList();
    await openCreateForm(user);
    await fill(user, NAME, "Гаражи");
    await toggle(user, "Къщи", "Активна");
    await waitFor(() => expect(backend.find("Къщи")!.is_active).toBe(false));

    expect(screen.queryByText("Зареждане...")).not.toBeInTheDocument();
    expect(listedNames()).toEqual(["Къщи", "Апартаменти", "Парцели"]);
    releaseList();
    await waitForStatus("Къщи", "Неактивна");
    expect(createForm()).toBeInTheDocument();
    expect(screen.getByLabelText(NAME)).toHaveValue("Гаражи");
  });
});

describe("CategoriesManager – create", () => {
  it("opens an empty form with defaults", async () => {
    const { user } = await renderScreen();
    expect(createForm()).not.toBeInTheDocument();
    await openCreateForm(user);

    expect(createForm()).toBeInTheDocument();
    expect(screen.getByLabelText(NAME)).toHaveValue("");
    expect(screen.getByLabelText(NAME)).toHaveAttribute("placeholder", "Например: Апартаменти");
    expect(screen.getByLabelText(NAME_EN)).toHaveValue("");
    expect(screen.getByLabelText(NAME_EN)).toHaveAttribute("placeholder", "Например: Apartments");
    expect(screen.getByLabelText(SLUG)).toHaveValue("");
    expect(screen.getByLabelText(SLUG)).toHaveAttribute("placeholder", "apartments");
    expect(screen.getByLabelText(ICON)).toHaveValue("");
    expect(screen.getByLabelText(ICON)).toHaveAttribute("placeholder", "Например: home");
    expect(screen.getByLabelText(ACTIVE)).toBeChecked();
  });

  it("stores a valid category with every field, lists it and closes the form", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNameAndSlug(user, "Гаражи", "garazhi-2");
    await user.type(screen.getByLabelText(NAME_EN), "Garages");
    await user.type(screen.getByLabelText(ICON), "warehouse");
    await user.click(screen.getByLabelText(ACTIVE));
    await submitNew(user);

    await waitFor(() => expect(listedNames()).toEqual(["Гаражи"]));
    expect(backend.find("Гаражи")).toMatchObject({
      name_en: "Garages",
      slug: "garazhi-2",
      icon: "warehouse",
      is_active: false,
    });
    expect(createForm()).not.toBeInTheDocument();
    expect(within(rowOf("Гаражи")).getByRole("button", { name: "Неактивна" })).toBeInTheDocument();
  });

  it("stores an active category with empty optional fields when only the name is filled in", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fill(user, NAME, "Loft");
    await submitNew(user);

    await waitFor(() => expect(listedNames()).toEqual(["Loft"]));
    expect(backend.find("Loft")).toMatchObject({ name_en: null, slug: "loft", icon: null, is_active: true });
  });

  it("cancel closes the form, stores nothing, and reopening starts empty without errors", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNameAndSlug(user, "Гаражи", "Garazhi");
    await submitNew(user);
    expect(screen.getByText(SLUG_INVALID)).toBeInTheDocument();
    await cancelForm(user);
    expect(createForm()).not.toBeInTheDocument();
    await openCreateForm(user);

    expect(screen.getByLabelText(NAME)).toHaveValue("");
    expect(screen.getByLabelText(SLUG)).toHaveValue("");
    expect(screen.queryByText(SLUG_INVALID)).not.toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("quirk: a new category always gets sort order 0, so it goes to the top of an ordered list", async () => {
    const { user, backend } = await renderScreen();
    await openCreateForm(user);
    await fill(user, NAME, "Loft");
    await submitNew(user);

    await waitFor(() => expect(listedNames()).toEqual(["Loft", "Къщи", "Апартаменти", "Парцели"]));
    expect(backend.find("Loft")!.sort_order).toBe(0);
  });

  it("after a server error the form stays open with its values and shows the error, and saving again works", async () => {
    const { user, backend } = await renderScreen([]);
    backend.failNext("POST", 500);
    await openCreateForm(user);
    await fill(user, NAME, "Loft");
    await submitNew(user);
    await expectError("Грешка");

    expect(screen.getByLabelText(NAME)).toHaveValue("Loft");
    expect(backend.all()).toHaveLength(0);
    await submitNew(user);
    await waitFor(() => expect(listedNames()).toEqual(["Loft"]));
  });

  it("a slug that is already used is refused with a message, and a corrected slug is saved", async () => {
    const { user, backend } = await renderScreen([HOUSES]);
    await openCreateForm(user);
    await fillNameAndSlug(user, "Вили", "kashti");
    await submitNew(user);
    await expectError("Категория с този slug вече съществува");

    expect(createForm()).toBeInTheDocument();
    expect(backend.all()).toHaveLength(1);
    await fill(user, SLUG, "vili");
    await submitNew(user);
    await waitFor(() => expect(backend.find("Вили")).toMatchObject({ slug: "vili" }));
  });

  it("quirk: a Bulgarian name that is already used is refused with a general message", async () => {
    const { user, backend } = await renderScreen([HOUSES]);
    await openCreateForm(user);
    await fillNameAndSlug(user, "Къщи", "vili");
    await submitNew(user);
    await expectError("Грешка при създаване на категория");

    expect(createForm()).toBeInTheDocument();
    expect(backend.all()).toEqual([HOUSES]);
  });

  it("when the reload after a save fails, the form closes, the old list stays and the error is shown", async () => {
    const { user, backend } = await renderScreen([HOUSES]);
    backend.failNext("GET", 500);
    await openCreateForm(user);
    await fill(user, NAME, "Loft");
    await submitNew(user);

    await waitFor(() => {
      expect(createForm()).not.toBeInTheDocument();
      expect(listedNames()).toEqual(["Къщи"]);
    });
    expect(backend.find("Loft")).toBeDefined();
    await expectError("Грешка");
  });
});

describe("CategoriesManager – validation", () => {
  it.each([
    ["empty", ""],
    ["only spaces", "   "],
  ])("requires a Bulgarian name (%s) and stores nothing", async (_label, name) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNameAndSlug(user, name, "garazhi");
    await submitNew(user);

    expect(screen.getByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(screen.queryByText(SLUG_REQUIRED)).not.toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("rejects a Bulgarian name over 50 characters and accepts exactly 50", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await pasteInto(user, NAME, "а".repeat(51));
    await fill(user, SLUG, "garazhi");
    await submitNew(user);
    expect(screen.getByText(NAME_TOO_LONG)).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
    await pasteInto(user, NAME, "а".repeat(50));
    await fill(user, SLUG, "garazhi");
    await submitNew(user);

    await waitFor(() => expect(backend.find("а".repeat(50))).toBeDefined());
  });

  it.each([
    ["empty", ""],
    ["only spaces", "   "],
  ])("requires a slug (%s) and stores nothing", async (_label, slug) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNameAndSlug(user, "Гаражи", slug);
    await submitNew(user);

    expect(screen.getByText(SLUG_REQUIRED)).toBeInTheDocument();
    expect(screen.queryByText(NAME_REQUIRED)).not.toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it.each([
    ["a capital first letter", "Garazhi"],
    ["a Cyrillic last letter", "garazhи"],
    ["a space", "novi garazhi"],
  ])("rejects a slug with %s and stores nothing", async (_label, slug) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNameAndSlug(user, "Гаражи", slug);
    await submitNew(user);

    expect(screen.getByText(SLUG_INVALID)).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("clears a field's error only when that field is edited", async () => {
    const { user } = await renderScreen([]);
    await openCreateForm(user);
    await submitNew(user);
    expect(screen.getByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(SLUG_REQUIRED)).toBeInTheDocument();

    await user.type(screen.getByLabelText(NAME_EN), "Garages");
    expect(screen.getByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(SLUG_REQUIRED)).toBeInTheDocument();

    await user.type(screen.getByLabelText(SLUG), "g");
    expect(screen.getByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(screen.queryByText(SLUG_REQUIRED)).not.toBeInTheDocument();
  });

  it("a slug filled in from the name loses its 'required' message too", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await submitNew(user);
    await user.type(screen.getByLabelText(NAME), "Loft");

    expect(screen.queryByText(NAME_REQUIRED)).not.toBeInTheDocument();
    expect(screen.getByLabelText(SLUG)).toHaveValue("loft");
    expect(screen.queryByText(SLUG_REQUIRED)).not.toBeInTheDocument();
    await submitNew(user);
    await waitFor(() => expect(backend.find("Loft")).toMatchObject({ slug: "loft" }));
  });
});

describe("CategoriesManager – slug", () => {
  it.each([
    ["Studio 24", "studio-24"],
    ["Loft   & (Studio)!", "loft-studio"],
    ["Co-working", "co-working"],
  ])("fills the slug from the Bulgarian name: '%s' becomes '%s'", async (name, slug) => {
    const { user } = await renderScreen([]);
    await openCreateForm(user);
    await fill(user, NAME, name);

    expect(screen.getByLabelText(SLUG)).toHaveValue(slug);
  });

  it("a Cyrillic name fills in a slug in Latin letters, which is saved", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fill(user, NAME, "Къщи и вили");
    expect(screen.getByLabelText(SLUG)).toHaveValue("kashti-i-vili");
    await submitNew(user);

    await waitFor(() => expect(backend.find("Къщи и вили")).toMatchObject({ slug: "kashti-i-vili" }));
  });

  it("quirk: spaces around the name are stored as typed, but not in the slug", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fill(user, NAME, "  Loft ");
    expect(screen.getByLabelText(SLUG)).toHaveValue("loft");
    await submitNew(user);

    await waitFor(() => expect(backend.find("  Loft ")).toMatchObject({ slug: "loft" }));
  });

  it("changing the name again keeps a slug typed by hand", async () => {
    const { user } = await renderScreen([]);
    await openCreateForm(user);
    await fillNameAndSlug(user, "Гаражи", "moi-garazhi");
    await user.type(screen.getByLabelText(NAME), " 2");

    expect(screen.getByLabelText(SLUG)).toHaveValue("moi-garazhi");
    expect(screen.queryByText(ADDRESS_CHANGES)).not.toBeInTheDocument();
  });

  it("renaming an existing category keeps its slug", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await fill(user, NAME, "Flats");
    expect(screen.queryByText(ADDRESS_CHANGES)).not.toBeInTheDocument();
    await submitChanges(user);

    await waitFor(() => expect(listedNames()).toContain("Flats"));
    expect(backend.find("Flats")).toMatchObject({ id: 1, slug: "apartamenti" });
  });

  it("editing the slug of an existing category warns that its public address changes, and stores it", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await fill(user, SLUG, "zhilishta");
    expect(screen.getByText(ADDRESS_CHANGES)).toBeInTheDocument();
    await submitChanges(user);

    await waitFor(() => expect(backend.find("Апартаменти")).toMatchObject({ slug: "zhilishta" }));
  });
});

describe("CategoriesManager – edit", () => {
  it("opens the form prefilled with the category", async () => {
    const { user } = await renderScreen();
    await openEditForm(user, "Апартаменти");

    expect(editForm()).toBeInTheDocument();
    expect(screen.getByLabelText(NAME)).toHaveValue("Апартаменти");
    expect(screen.getByLabelText(NAME_EN)).toHaveValue("Apartments");
    expect(screen.getByLabelText(SLUG)).toHaveValue("apartamenti");
    expect(screen.getByLabelText(ICON)).toHaveValue("home");
    expect(screen.getByLabelText(ACTIVE)).toBeChecked();
  });

  it("shows a missing English name and icon as empty fields", async () => {
    const { user } = await renderScreen();
    await openEditForm(user, "Парцели");

    expect(screen.getByLabelText(NAME_EN)).toHaveValue("");
    expect(screen.getByLabelText(ICON)).toHaveValue("");
    expect(screen.getByLabelText(ACTIVE)).not.toBeChecked();
  });

  it("saves the changes in place, and cleared optional fields become empty", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await fillNameAndSlug(user, "Жилища", "apartamenti");
    await user.clear(screen.getByLabelText(NAME_EN));
    await user.clear(screen.getByLabelText(ICON));
    await submitChanges(user);

    await waitFor(() => expect(listedNames()).toEqual(["Къщи", "Жилища", "Парцели"]));
    expect(backend.find("Жилища")).toEqual({ ...APARTMENTS, name_bg: "Жилища", name_en: null, icon: null });
    expect(editForm()).not.toBeInTheDocument();
    expect(within(rowOf("Жилища")).getAllByText("—")).toHaveLength(2);
  });

  it("cancel keeps the category, and 'Добави категория' then opens an empty form", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await fill(user, NAME, "Жилища");
    await cancelForm(user);
    expect(editForm()).not.toBeInTheDocument();
    await openCreateForm(user);

    expect(createForm()).toBeInTheDocument();
    expect(screen.getByLabelText(NAME)).toHaveValue("");
    expect(backend.find("Апартаменти")).toEqual(APARTMENTS);
  });

  it("editing another category replaces the form's values", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await openEditForm(user, "Къщи");
    expect(screen.getByLabelText(NAME)).toHaveValue("Къщи");
    await fill(user, NAME_EN, "Family houses");
    await submitChanges(user);

    await waitFor(() => expect(backend.find("Къщи")!.name_en).toBe("Family houses"));
    expect(backend.find("Апартаменти")).toEqual(APARTMENTS);
  });

  it("'Добави категория' while editing opens an empty form", async () => {
    const { user } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await openCreateForm(user);

    expect(createForm()).toBeInTheDocument();
    expect(screen.getByLabelText(NAME)).toHaveValue("");
  });

  it("error messages from a rejected form go away when another category is opened", async () => {
    const { user } = await renderScreen();
    await openCreateForm(user);
    await submitNew(user);
    await openEditForm(user, "Апартаменти");

    expect(screen.getByLabelText(NAME)).toHaveValue("Апартаменти");
    expect(screen.queryByText(NAME_REQUIRED)).not.toBeInTheDocument();
    expect(screen.queryByText(SLUG_REQUIRED)).not.toBeInTheDocument();
  });

  it("an edited slug that is not valid shows the error instead of the warning", async () => {
    const { user } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await fill(user, SLUG, "Жилища");
    expect(screen.getByText(ADDRESS_CHANGES)).toBeInTheDocument();
    await submitChanges(user);

    expect(screen.getByText(SLUG_INVALID)).toBeInTheDocument();
    expect(screen.queryByText(ADDRESS_CHANGES)).not.toBeInTheDocument();
  });

  it("can't be saved again while a save is under way", async () => {
    const { user } = await renderScreen();
    const release = holdRequests("put", "*/api/admin/categories/:id");
    await openEditForm(user, "Апартаменти");
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeEnabled();
    await submitChanges(user);
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeDisabled();

    release();
    await waitFor(() => expect(editForm()).not.toBeInTheDocument());
  });

  it("another category's slug is refused with a message and the form stays open", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await fill(user, SLUG, "kashti");
    await submitChanges(user);
    await expectError("Категория с този slug вече съществува");

    expect(editForm()).toBeInTheDocument();
    expect(backend.find("Апартаменти")).toEqual(APARTMENTS);
  });

  it("after a server error the edit form stays open and shows the error, and saving again works", async () => {
    const { user, backend } = await renderScreen();
    backend.failNext("PUT", 500);
    await openEditForm(user, "Апартаменти");
    await fill(user, NAME_EN, "Flats");
    await submitChanges(user);
    await expectError("Грешка");
    await fill(user, ICON, "building");

    expect(editForm()).toBeInTheDocument();
    expect(backend.find("Апартаменти")).toEqual(APARTMENTS);
    await submitChanges(user);
    await waitFor(() => expect(backend.find("Апартаменти")).toMatchObject({ name_en: "Flats", icon: "building" }));
  });
});

describe("CategoriesManager – activation", () => {
  it("toggles a category between active and inactive and changes nothing else", async () => {
    const { user, backend } = await renderScreen();

    await toggle(user, "Апартаменти", "Активна");
    await waitForStatus("Апартаменти", "Неактивна");
    expect(backend.find("Апартаменти")).toEqual({ ...APARTMENTS, is_active: false });

    await toggle(user, "Апартаменти", "Неактивна");
    await waitForStatus("Апартаменти", "Активна");
    expect(backend.find("Апартаменти")).toEqual(APARTMENTS);
  });

  it("a failed change leaves the list as it was and shows the error, and clicking again works", async () => {
    const { user, backend } = await renderScreen();
    backend.failNext("PUT", 500);
    await toggle(user, "Апартаменти", "Активна");
    await expectError("Грешка");
    expect(within(rowOf("Апартаменти")).getByRole("button", { name: "Активна" })).toBeInTheDocument();
    expect(backend.find("Апартаменти")).toEqual(APARTMENTS);

    await toggle(user, "Апартаменти", "Активна");
    await waitForStatus("Апартаменти", "Неактивна");
    expect(backend.find("Апартаменти")!.is_active).toBe(false);
  });

  it("quirk: saving a form that was open during a status change puts the old status back", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await toggle(user, "Апартаменти", "Активна");
    await waitForStatus("Апартаменти", "Неактивна");
    expect(screen.getByLabelText(ACTIVE)).toBeChecked();
    await submitChanges(user);

    await waitForStatus("Апартаменти", "Активна");
    expect(backend.find("Апартаменти")!.is_active).toBe(true);
  });
});

describe("CategoriesManager – delete", () => {
  it("asks for confirmation; cancel and Escape keep the category", async () => {
    const { user, backend } = await renderScreen();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Изтрий Апартаменти" }));

    const dialog = screen.getByRole("dialog", { name: "Изтриване на категория" });
    expect(
      within(dialog).getByText(
        'Сигурни ли сте, че искате да изтриете категорията "Апартаменти"? Това действие не може да бъде отменено.'
      )
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Отказ" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Изтрий Апартаменти" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedNames()).toContain("Апартаменти");
    expect(backend.find("Апартаменти")).toBeDefined();
  });

  it("removes the category after confirmation", async () => {
    const { user, backend } = await renderScreen();
    await confirmDelete(user, "Апартаменти");

    await waitFor(() => expect(listedNames()).toEqual(["Къщи", "Парцели"]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(backend.find("Апартаменти")).toBeUndefined();
  });

  it("the dialog waits for the delete to finish, and can't be closed meanwhile", async () => {
    const { user } = await renderScreen();
    const release = holdRequests("delete", "*/api/admin/categories/:id");
    await confirmDelete(user, "Апартаменти");
    await user.keyboard("{Escape}");
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Изтрий" })).toBeDisabled();
    expect(listedNames()).toContain("Апартаменти");

    release();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(listedNames()).not.toContain("Апартаменти");
  });

  it("a category with listings is not deleted; the dialog closes and a message says why", async () => {
    const { user, backend } = await renderScreen(ALL, { usedIds: [APARTMENTS.id] });
    await confirmDelete(user, "Апартаменти");
    await expectError("Не можете да изтриете категория, която има свързани имоти");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedNames()).toContain("Апартаменти");
    expect(backend.find("Апартаменти")).toBeDefined();
  });

  it("after a server error the list stays and the error is shown, and deleting again works", async () => {
    const { user, backend } = await renderScreen();
    backend.failNext("DELETE", 500);
    await confirmDelete(user, "Апартаменти");
    await expectError("Грешка");
    expect(listedNames()).toContain("Апартаменти");
    expect(backend.find("Апартаменти")).toBeDefined();
    await confirmDelete(user, "Апартаменти");

    await waitFor(() => expect(listedNames()).toEqual(["Къщи", "Парцели"]));
  });

  it("when the reload after a delete fails, the error is shown and the deleted category is gone from the list", async () => {
    const { user, backend } = await renderScreen();
    backend.failNext("GET", 500);
    await confirmDelete(user, "Апартаменти");
    await expectError("Грешка");

    expect(listedNames()).toEqual(["Къщи", "Парцели"]);
    expect(backend.find("Апартаменти")).toBeUndefined();
  });

  it("deleting the category being edited closes its form", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Апартаменти");
    await confirmDelete(user, "Апартаменти");
    await waitFor(() => expect(listedNames()).toEqual(["Къщи", "Парцели"]));

    expect(editForm()).not.toBeInTheDocument();
    expect(backend.all()).toEqual([HOUSES, PLOTS]);
  });
});
