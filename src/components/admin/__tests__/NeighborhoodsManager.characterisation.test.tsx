/**
 * Characterisation tests for the "Квартали" admin screen.
 *
 * They pin down today's behaviour so the screen can be refactored safely.
 * Rules (see the refactoring plan):
 * - talk to the screen only as an admin would: roles, labels and visible Bulgarian text;
 * - the only fake is the HTTP backend (/api/admin/neighborhoods), checked by its stored state;
 * - no CSS classes, test ids, internal state, hooks or module mocks.
 * Tests named "quirk:" record current behaviour that we may change on purpose later.
 */
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import NeighborhoodsManager from "@/components/admin/NeighborhoodsManager";
import {
  installNeighborhoodsBackend,
  neighborhood,
  type StoredNeighborhood,
} from "@/test/fakes/neighborhoods-backend";
import { holdRequests } from "@/test/hold-requests";

const CENTER = neighborhood({
  id: 1,
  name_bg: "Център",
  name_en: "Center",
  slug: "center",
  description: "Сърцето на града",
  center_lat: 42.42583,
  center_lng: 25.63452,
  amenities: ["Парк Пети октомври"],
  transport_info: { автобус: ["2", "20"] },
  seo_title: "Имоти в Център",
  seo_description: "Апартаменти и офиси в центъра",
  seo_keywords: "център, имоти",
});
const LOZENETS = neighborhood({ id: 2, name_bg: "Лозенец", name_en: "Lozenets", slug: "lozenets" });
const SAMARA = neighborhood({ id: 3, name_bg: "Самара", slug: "samara" });
const ALL = [CENTER, LOZENETS, SAMARA];

const NAME = "Име (български) *";
const NAME_EN = "Име (английски) *";
const SLUG = "Slug *";
const DESCRIPTION = "Описание";
const LAT = "Централна ширина (lat)";
const LNG = "Централна дължина (lng)";
const SEO_TITLE = "SEO заглавие";
const SEO_DESCRIPTION = "SEO описание";
const SEO_KEYWORDS = "SEO ключови думи";
const FIELDS = [NAME, NAME_EN, SLUG, DESCRIPTION, LAT, LNG, SEO_TITLE, SEO_DESCRIPTION, SEO_KEYWORDS];

const NAME_REQUIRED = "Българското име е задължително";
const NAME_TOO_LONG = "Българското име не може да бъде повече от 100 символа";
const NAME_EN_REQUIRED = "Английското име е задължително";
const NAME_EN_TOO_LONG = "Английското име не може да бъде повече от 100 символа";
const SLUG_REQUIRED = "Slug е задължителен";
const SLUG_INVALID = "Slug може да съдържа само малки букви, цифри и тирета";
const ADDRESS_CHANGES = "Нов slug сменя публичния адрес на страницата и старите връзки към нея спират да работят.";
const BOTH_COORDINATES = "Ако е предоставена една координата, трябва да бъдат предоставени и двете";
const LAT_INVALID = "Невалидна ширина (трябва да бъде между -90 и 90)";
const LNG_INVALID = "Невалидна дължина (трябва да бъде между -180 и 180)";
const LOAD_FAILED = "Грешка при зареждане на квартали";
const SLUG_TAKEN = "Квартал с този slug вече съществува";

/** user-event waits for a timer between steps, about 15 ms each on Windows. The screen has no timing of its own, so skip it. */
const setupUser = () => userEvent.setup({ delay: null });
type User = ReturnType<typeof setupUser>;

async function renderScreen(seed: StoredNeighborhood[] = ALL, options?: { usedIds?: number[] }) {
  const backend = installNeighborhoodsBackend(seed, options);
  const user = setupUser();
  renderManager();
  await waitForList();
  return { backend, user };
}

/** The admin layout shows the error messages, so the screen needs its provider. */
const renderManager = () => render(<NeighborhoodsManager />, { wrapper: AdminToastProvider });

/** Names of the listed neighborhoods, top to bottom. */
function listedNames(): string[] {
  return screen
    .queryAllByRole("button", { name: /^Редактирай / })
    .map((button) => button.getAttribute("aria-label")!.replace(/^Редактирай /, ""));
}

const rowOf = (name: string) =>
  screen.getAllByRole("row").find((row) => within(row).queryByText(name, { exact: true }))!;

const waitForList = () => screen.findByRole("table");

const createForm = () => screen.queryByRole("heading", { name: "Нов квартал" });
const editForm = () => screen.queryByRole("heading", { name: "Редактиране на квартал" });

async function openCreateForm(user: User) {
  await user.click(screen.getByRole("button", { name: "Добави квартал" }));
}

const openEditForm = (user: User, name: string) =>
  user.click(screen.getByRole("button", { name: `Редактирай ${name}` }));

/**
 * Replaces a field's text: selects it all and pastes over it, or only clears it when the new text is empty.
 * (Every user-event call costs about 15 ms on Windows, and typing key by key is slow, so this makes one call.)
 */
async function fill(user: User, label: string, value: string) {
  const field = screen.getByLabelText<HTMLInputElement>(label);
  if (!value) return user.clear(field);
  field.focus();
  field.select();
  await user.paste(value);
}

async function fillNames(user: User, name: string, nameEn: string) {
  await fill(user, NAME, name);
  await fill(user, NAME_EN, nameEn);
}

/**
 * Sets a coordinate field to a value in one go, like selecting its text and pasting in a browser.
 * (jsdom has no text selection in number inputs, so user-event can't type a minus sign there.)
 */
function enterCoordinate(label: typeof LAT | typeof LNG, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function enterCoordinates(lat: string, lng: string) {
  enterCoordinate(LAT, lat);
  enterCoordinate(LNG, lng);
}

/** What the form's fields hold, top to bottom. */
const formValues = () => FIELDS.map((label) => screen.getByLabelText<HTMLInputElement>(label).value);

const submitNew = (user: User) => user.click(screen.getByRole("button", { name: "Създай квартал" }));
const submitChanges = (user: User) => user.click(screen.getByRole("button", { name: "Запази промените" }));
const cancelForm = (user: User) => user.click(screen.getByRole("button", { name: "Отказ" }));

async function confirmDelete(user: User, name: string) {
  await user.click(screen.getByRole("button", { name: `Изтрий ${name}` }));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Изтрий" }));
}

const expectError = async (message: string) =>
  expect((await screen.findByRole("alert")).textContent).toBe(message);

describe("NeighborhoodsManager – loading and list", () => {
  it("shows a loading message until the list arrives", async () => {
    installNeighborhoodsBackend(ALL);
    renderManager();
    expect(screen.getByText("Зареждане...")).toBeInTheDocument();
    await waitForList();

    expect(screen.queryByText("Зареждане...")).not.toBeInTheDocument();
  });

  it("lists neighborhoods by Bulgarian name with their details, coordinates rounded to 4 decimals", async () => {
    await renderScreen();

    expect(listedNames()).toEqual(["Лозенец", "Самара", "Център"]);
    const center = within(rowOf("Център"));
    expect(center.getByText("Center")).toBeInTheDocument();
    expect(center.getByText("center")).toBeInTheDocument();
    expect(center.getByText("42.4258, 25.6345")).toBeInTheDocument();
  });

  it("shows the screen title and names every column of the table, with no status column", async () => {
    await renderScreen();

    expect(screen.getByRole("heading", { name: "Квартали Стара Загора" })).toBeInTheDocument();
    expect(screen.getByText("Управление на квартали в Стара Загора")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Име (български)",
      "Име (английски)",
      "Slug",
      "Координати",
      "Действия",
    ]);
  });

  it("shows a dash for missing coordinates and a missing English name", async () => {
    await renderScreen();

    expect(within(rowOf("Център")).queryByText("—")).not.toBeInTheDocument();
    expect(within(rowOf("Лозенец")).getAllByText("—")).toHaveLength(1);
    expect(within(rowOf("Самара")).getAllByText("—")).toHaveLength(2);
  });

  it("says there are no neighborhoods when the list is empty", async () => {
    await renderScreen([]);

    expect(screen.getByText("Няма създадени квартали")).toBeInTheDocument();
  });

  it("a failed load shows the error above the empty list", async () => {
    const backend = installNeighborhoodsBackend(ALL);
    backend.failNext("GET", 500);
    renderManager();

    expect(await screen.findByText("Няма създадени квартали")).toBeInTheDocument();
    await expectError(LOAD_FAILED);
  });

  it("a reload keeps the list and an open form on the screen", async () => {
    const { user, backend } = await renderScreen();
    const releaseList = backend.holdList();
    await openCreateForm(user);
    await fill(user, NAME, "Казански");
    await confirmDelete(user, "Самара");
    await waitFor(() => expect(listedNames()).toEqual(["Лозенец", "Център"]));

    expect(screen.queryByText("Зареждане...")).not.toBeInTheDocument();
    releaseList();
    expect(createForm()).toBeInTheDocument();
    expect(screen.getByLabelText(NAME)).toHaveValue("Казански");
  });
});

describe("NeighborhoodsManager – create", () => {
  it("opens an empty form with a hint in every field", async () => {
    const { user } = await renderScreen();
    expect(createForm()).not.toBeInTheDocument();
    await openCreateForm(user);

    expect(createForm()).toBeInTheDocument();
    expect(formValues()).toEqual(FIELDS.map(() => ""));
    expect(FIELDS.map((label) => screen.getByLabelText(label).getAttribute("placeholder"))).toEqual([
      "Например: Център",
      "Например: Center",
      "centar",
      "Кратко описание на квартала...",
      "42.4258",
      "25.6345",
      "SEO заглавие",
      "SEO описание",
      "ключови, думи, разделени, със, запетаи",
    ]);
  });

  it("stores a valid neighborhood with every field, lists it and closes the form", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    await fill(user, SLUG, "kazanski-2");
    await fill(user, DESCRIPTION, "Тих квартал");
    enterCoordinates("42.41", "25.65");
    await fill(user, SEO_TITLE, "Имоти в Казански");
    await fill(user, SEO_DESCRIPTION, "Къщи и апартаменти");
    await fill(user, SEO_KEYWORDS, "казански, къщи");
    await submitNew(user);

    await waitFor(() => expect(listedNames()).toEqual(["Казански"]));
    expect(backend.all()).toEqual([
      neighborhood({
        id: 1,
        name_bg: "Казански",
        name_en: "Kazanski",
        slug: "kazanski-2",
        description: "Тих квартал",
        center_lat: 42.41,
        center_lng: 25.65,
        seo_title: "Имоти в Казански",
        seo_description: "Къщи и апартаменти",
        seo_keywords: "казански, къщи",
      }),
    ]);
    expect(createForm()).not.toBeInTheDocument();
    expect(within(rowOf("Казански")).getByText("42.4100, 25.6500")).toBeInTheDocument();
  });

  it("stores empty optional fields as missing when only the names are filled in", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    await submitNew(user);

    await waitFor(() => expect(listedNames()).toEqual(["Казански"]));
    expect(backend.all()).toEqual([
      neighborhood({ id: 1, name_bg: "Казански", name_en: "Kazanski", slug: "kazanski" }),
    ]);
  });

  it("accepts a Bulgarian name that is already used", async () => {
    const { user, backend } = await renderScreen([LOZENETS]);
    await openCreateForm(user);
    await fillNames(user, "Лозенец", "Lozenets 2");
    await submitNew(user);

    await waitFor(() => expect(listedNames()).toEqual(["Лозенец", "Лозенец"]));
    expect(backend.all().map((stored) => stored.slug)).toEqual(["lozenets", "lozenets-2"]);
  });

  it("cancel closes the form, stores nothing, and reopening starts empty without errors", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fill(user, NAME, "Казански");
    await submitNew(user);
    expect(screen.getByText(NAME_EN_REQUIRED)).toBeInTheDocument();
    await cancelForm(user);
    expect(createForm()).not.toBeInTheDocument();
    await openCreateForm(user);

    expect(screen.getByLabelText(NAME)).toHaveValue("");
    expect(screen.queryByText(NAME_EN_REQUIRED)).not.toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("quirk: names are stored with their outer spaces", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "  Казански ", " Kazanski  ");
    await submitNew(user);

    await waitFor(() =>
      expect(backend.find("  Казански ")).toMatchObject({ name_en: " Kazanski  ", slug: "kazanski" })
    );
  });

  it("after a server error the form stays open with its values and shows the error, and saving again works", async () => {
    const { user, backend } = await renderScreen([]);
    backend.failNext("POST", 500);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    await submitNew(user);
    await expectError("Грешка при създаване на квартал");

    expect(screen.getByLabelText(NAME)).toHaveValue("Казански");
    expect(backend.all()).toHaveLength(0);
    await submitNew(user);
    await waitFor(() => expect(listedNames()).toEqual(["Казански"]));
  });

  it("a slug that is already used is refused with a message, and a corrected slug is saved", async () => {
    const { user, backend } = await renderScreen([LOZENETS]);
    await openCreateForm(user);
    await fillNames(user, "Нов Лозенец", "Lozenets");
    await submitNew(user);
    await expectError(SLUG_TAKEN);

    expect(createForm()).toBeInTheDocument();
    expect(backend.all()).toEqual([LOZENETS]);
    await fill(user, SLUG, "nov-lozenets");
    await submitNew(user);
    await waitFor(() => expect(backend.find("Нов Лозенец")).toMatchObject({ slug: "nov-lozenets" }));
  });

  it("when the reload after a save fails, the form closes, the old list stays and the error is shown", async () => {
    const { user, backend } = await renderScreen([LOZENETS]);
    backend.failNext("GET", 500);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    await submitNew(user);

    await waitFor(() => {
      expect(createForm()).not.toBeInTheDocument();
      expect(listedNames()).toEqual(["Лозенец"]);
    });
    expect(backend.find("Казански")).toBeDefined();
    await expectError(LOAD_FAILED);
  });
});

describe("NeighborhoodsManager – validation", () => {
  it("requires both names and a slug when the form is empty, and stores nothing", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await submitNew(user);

    expect(screen.getByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(NAME_EN_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(SLUG_REQUIRED)).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("rejects a Bulgarian name of only spaces and stores nothing", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "   ", "Kazanski");
    await submitNew(user);

    expect(screen.getByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(screen.queryByText(NAME_EN_REQUIRED)).not.toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("rejects an English name of only spaces and stores nothing", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "   ");
    await fill(user, SLUG, "kazanski");
    await submitNew(user);

    expect(screen.getByText(NAME_EN_REQUIRED)).toBeInTheDocument();
    expect(screen.queryByText(NAME_REQUIRED)).not.toBeInTheDocument();
    expect(screen.queryByText(SLUG_REQUIRED)).not.toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it.each([
    ["Bulgarian", NAME, NAME_TOO_LONG],
    ["English", NAME_EN, NAME_EN_TOO_LONG],
  ])("rejects a %s name over 100 characters and accepts exactly 100", async (_label, field, message) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    await fill(user, field, "a".repeat(101));
    await submitNew(user);
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
    await fill(user, field, "a".repeat(100));
    await submitNew(user);

    await waitFor(() => expect(backend.all()).toHaveLength(1));
  });

  it("treats a slug of only spaces as missing and stores nothing", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    await fill(user, SLUG, "   ");
    await submitNew(user);

    expect(screen.getByText(SLUG_REQUIRED)).toBeInTheDocument();
    expect(screen.queryByText(NAME_EN_REQUIRED)).not.toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it.each([
    ["a capital first letter", "Kazanski"],
    ["a Cyrillic last letter", "kazanskи"],
    ["a space", "nov kazanski"],
  ])("rejects a slug with %s and stores nothing", async (_label, slug) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    await fill(user, SLUG, slug);
    await submitNew(user);

    expect(screen.getByText(SLUG_INVALID)).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("clears a field's error only when that field is edited", async () => {
    const { user } = await renderScreen([]);
    await openCreateForm(user);
    await submitNew(user);
    await fill(user, DESCRIPTION, "Тих квартал");
    expect(screen.getByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(NAME_EN_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(SLUG_REQUIRED)).toBeInTheDocument();
    await fill(user, NAME, "Казански");

    expect(screen.queryByText(NAME_REQUIRED)).not.toBeInTheDocument();
    expect(screen.getByText(NAME_EN_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(SLUG_REQUIRED)).toBeInTheDocument();
  });

  it("a slug filled in from the English name loses its 'required' message too", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await submitNew(user);
    await fillNames(user, "Казански", "Kazanski");

    expect(screen.queryByText(NAME_EN_REQUIRED)).not.toBeInTheDocument();
    expect(screen.getByLabelText(SLUG)).toHaveValue("kazanski");
    expect(screen.queryByText(SLUG_REQUIRED)).not.toBeInTheDocument();
    await submitNew(user);
    await waitFor(() => expect(backend.find("Казански")).toMatchObject({ slug: "kazanski" }));
  });
});

describe("NeighborhoodsManager – coordinates", () => {
  it.each([
    ["latitude above 90 or below -90", LAT, ["90.5", "-90.5"], LAT_INVALID, LNG_INVALID],
    ["longitude above 180 or below -180", LNG, ["180.5", "-180.5"], LNG_INVALID, LAT_INVALID],
  ] as const)("rejects a %s, and stores nothing", async (_label, field, [above, below], message, otherMessage) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    enterCoordinates("42.41", "25.65");
    enterCoordinate(field, above);
    await submitNew(user);
    expect(screen.getByText(message)).toBeInTheDocument();
    enterCoordinate(field, below);
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    await submitNew(user);

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText(otherMessage)).not.toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it.each([
    ["90", "180"],
    ["-90", "-180"],
  ])("accepts the limits %s and %s", async (lat, lng) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    enterCoordinates(lat, lng);
    await submitNew(user);

    await waitFor(() =>
      expect(backend.find("Казански")).toMatchObject({ center_lat: Number(lat), center_lng: Number(lng) })
    );
  });

  it.each([
    ["latitude", LAT, LNG],
    ["longitude", LNG, LAT],
  ] as const)(
    "quirk: only a %s shows the same message under both fields, and filling in the other clears only its own",
    async (_label, filled, missing) => {
      const { user, backend } = await renderScreen([]);
      await openCreateForm(user);
      await fillNames(user, "Казански", "Kazanski");
      enterCoordinate(filled, "42.41");
      await submitNew(user);
      expect(screen.getAllByText(BOTH_COORDINATES)).toHaveLength(2);
      expect(backend.all()).toHaveLength(0);
      enterCoordinate(missing, "25.65");

      expect(screen.getAllByText(BOTH_COORDINATES)).toHaveLength(1);
    }
  );

  it.each([
    ["latitude", "0", "25.65", { center_lat: 0, center_lng: 25.65 }, "0.0000, 25.6500"],
    ["longitude", "42.41", "0", { center_lat: 42.41, center_lng: 0 }, "42.4100, 0.0000"],
  ])("stores a %s of 0 and shows it in the table", async (_label, lat, lng, stored, shown) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Kazanski");
    enterCoordinates(lat, lng);
    await submitNew(user);

    await waitFor(() => expect(listedNames()).toEqual(["Казански"]));
    expect(backend.find("Казански")).toMatchObject(stored);
    expect(within(rowOf("Казански")).getByText(shown)).toBeInTheDocument();
  });

  it("a neighborhood stored with one coordinate can't be saved until the other is filled in", async () => {
    const { user, backend } = await renderScreen([{ ...LOZENETS, center_lng: 25.65 }]);
    await openEditForm(user, "Лозенец");
    await fill(user, DESCRIPTION, "Тих квартал");
    await submitChanges(user);
    expect(screen.getAllByText(BOTH_COORDINATES)).toHaveLength(2);
    expect(backend.find("Лозенец")!.description).toBeNull();
    enterCoordinate(LAT, "42.41");
    await submitChanges(user);

    await waitFor(() =>
      expect(backend.find("Лозенец")).toEqual({
        ...LOZENETS,
        description: "Тих квартал",
        center_lat: 42.41,
        center_lng: 25.65,
      })
    );
  });

  it("a 0 already in the database shows as 0 in the table and in the form", async () => {
    const { user } = await renderScreen([{ ...LOZENETS, center_lat: 0, center_lng: 0 }]);
    expect(within(rowOf("Лозенец")).getByText("0.0000, 0.0000")).toBeInTheDocument();
    await openEditForm(user, "Лозенец");

    expect(screen.getByLabelText(LAT)).toHaveValue(0);
    expect(screen.getByLabelText(LNG)).toHaveValue(0);
  });
});

describe("NeighborhoodsManager – slug", () => {
  it.each([
    ["Tri   Chuchura 2 & (Sever)!", "tri-chuchura-2-sever"],
    [" - Center - ", "center"],
  ])("fills the slug from the English name: '%s' becomes '%s'", async (nameEn, slug) => {
    const { user } = await renderScreen([]);
    await openCreateForm(user);
    await fill(user, NAME_EN, nameEn);

    expect(screen.getByLabelText(SLUG)).toHaveValue(slug);
  });

  it("a Cyrillic English name still fills in a slug in Latin letters", async () => {
    const { user } = await renderScreen([]);
    await openCreateForm(user);
    await fillNames(user, "Казански", "Казански");

    expect(screen.getByLabelText(SLUG)).toHaveValue("kazanski");
  });

  it("changing the English name again keeps a slug typed by hand", async () => {
    const { user } = await renderScreen([]);
    await openCreateForm(user);
    await fill(user, NAME_EN, "Center");
    await fill(user, SLUG, "centar");
    await user.type(screen.getByLabelText(NAME_EN), " 2");

    expect(screen.getByLabelText(SLUG)).toHaveValue("centar");
  });

  it("changing the English name of an existing neighborhood keeps its slug", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Център");
    await fill(user, NAME_EN, "City Centre");
    expect(screen.queryByText(ADDRESS_CHANGES)).not.toBeInTheDocument();
    await submitChanges(user);

    await waitFor(() => expect(backend.find("Център")).toEqual({ ...CENTER, name_en: "City Centre" }));
  });

  it("editing the slug of an existing neighborhood warns that its public address changes, and stores it", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Център");
    await fill(user, SLUG, "centar");
    expect(screen.getByText(ADDRESS_CHANGES)).toBeInTheDocument();
    await submitChanges(user);

    await waitFor(() => expect(backend.find("Център")).toEqual({ ...CENTER, slug: "centar" }));
  });
});

describe("NeighborhoodsManager – edit", () => {
  it("opens the form prefilled with the neighborhood", async () => {
    const { user } = await renderScreen();
    await openEditForm(user, "Център");

    expect(editForm()).toBeInTheDocument();
    expect(formValues()).toEqual([
      "Център",
      "Center",
      "center",
      "Сърцето на града",
      "42.42583",
      "25.63452",
      "Имоти в Център",
      "Апартаменти и офиси в центъра",
      "център, имоти",
    ]);
  });

  it("shows missing details as empty fields", async () => {
    const { user } = await renderScreen();
    await openEditForm(user, "Самара");

    expect(formValues()).toEqual(["Самара", "", "samara", "", "", "", "", "", ""]);
  });

  it("saves the changes and keeps everything else, the slug, amenities and transport info included", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Център");
    await fill(user, NAME, "Бедечка");
    await fill(user, SEO_TITLE, "Имоти в Бедечка");
    enterCoordinates("42.43", "25.62");
    await submitChanges(user);

    await waitFor(() => expect(listedNames()).toEqual(["Бедечка", "Лозенец", "Самара"]));
    expect(backend.all()).toEqual([
      { ...CENTER, name_bg: "Бедечка", seo_title: "Имоти в Бедечка", center_lat: 42.43, center_lng: 25.62 },
      LOZENETS,
      SAMARA,
    ]);
    expect(editForm()).not.toBeInTheDocument();
  });

  it("cancel keeps the neighborhood, and 'Добави квартал' then opens an empty form", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Център");
    await fill(user, NAME, "Бедечка");
    await cancelForm(user);
    expect(editForm()).not.toBeInTheDocument();
    await openCreateForm(user);

    expect(createForm()).toBeInTheDocument();
    expect(formValues()).toEqual(FIELDS.map(() => ""));
    expect(backend.find("Център")).toEqual(CENTER);
  });

  it("editing another neighborhood replaces the form's values", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Център");
    await openEditForm(user, "Лозенец");
    expect(formValues()).toEqual(["Лозенец", "Lozenets", "lozenets", "", "", "", "", "", ""]);
    await fill(user, DESCRIPTION, "Тих квартал");
    await submitChanges(user);

    await waitFor(() => expect(backend.find("Лозенец")!.description).toBe("Тих квартал"));
    expect(backend.find("Център")).toEqual(CENTER);
  });

  it("clearing the description, SEO fields and coordinates clears them, and keeps amenities and transport info", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Център");
    await fill(user, DESCRIPTION, "");
    await fill(user, SEO_TITLE, "");
    await fill(user, SEO_DESCRIPTION, "");
    await fill(user, SEO_KEYWORDS, "");
    enterCoordinates("", "");
    await submitChanges(user);

    await waitFor(() => {
      expect(editForm()).not.toBeInTheDocument();
      expect(within(rowOf("Център")).getByText("—")).toBeInTheDocument();
    });
    expect(backend.find("Център")).toEqual({
      ...CENTER,
      description: null,
      center_lat: null,
      center_lng: null,
      seo_title: null,
      seo_description: null,
      seo_keywords: null,
    });
  });

  it("quirk: a neighborhood without an English name can't be saved until one is typed in", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Самара");
    await fill(user, DESCRIPTION, "Голям квартал");
    await submitChanges(user);
    expect(screen.getByText(NAME_EN_REQUIRED)).toBeInTheDocument();
    expect(backend.find("Самара")).toEqual(SAMARA);
    await fill(user, NAME_EN, "Samara");
    await submitChanges(user);

    await waitFor(() =>
      expect(backend.find("Самара")).toEqual({ ...SAMARA, name_en: "Samara", description: "Голям квартал" })
    );
  });

  it("'Добави квартал' while editing opens an empty form", async () => {
    const { user } = await renderScreen();
    await openEditForm(user, "Център");
    await openCreateForm(user);

    expect(createForm()).toBeInTheDocument();
    expect(formValues()).toEqual(FIELDS.map(() => ""));
  });

  it("can't be saved again while a save is under way", async () => {
    const { user } = await renderScreen();
    const release = holdRequests("put", "*/api/admin/neighborhoods/:id");
    await openEditForm(user, "Център");
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeEnabled();
    await submitChanges(user);
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeDisabled();

    release();
    await waitFor(() => expect(editForm()).not.toBeInTheDocument());
  });

  it("error messages from a rejected form go away when another neighborhood is opened", async () => {
    const { user } = await renderScreen();
    await openCreateForm(user);
    await submitNew(user);
    await openEditForm(user, "Център");

    expect(screen.getByLabelText(NAME)).toHaveValue("Център");
    expect(screen.queryByText(NAME_REQUIRED)).not.toBeInTheDocument();
    expect(screen.queryByText(SLUG_REQUIRED)).not.toBeInTheDocument();
  });

  it("another neighborhood's slug is refused with a message and the form stays open", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Център");
    await fill(user, SLUG, "lozenets");
    await submitChanges(user);
    await expectError(SLUG_TAKEN);

    expect(editForm()).toBeInTheDocument();
    expect(backend.find("Център")).toEqual(CENTER);
  });

  it("after a server error the edit form stays open and shows the error, and saving again works", async () => {
    const { user, backend } = await renderScreen();
    backend.failNext("PUT", 500);
    await openEditForm(user, "Център");
    await fill(user, SEO_TITLE, "Център на града");
    await submitChanges(user);
    await expectError("Грешка при обновяване на квартал");
    await fill(user, DESCRIPTION, "Тих квартал");

    expect(editForm()).toBeInTheDocument();
    expect(backend.find("Център")).toEqual(CENTER);
    await submitChanges(user);
    await waitFor(() =>
      expect(backend.find("Център")).toMatchObject({ seo_title: "Център на града", description: "Тих квартал" })
    );
  });
});

describe("NeighborhoodsManager – delete", () => {
  it("asks for confirmation; cancel and Escape keep the neighborhood", async () => {
    const { user, backend } = await renderScreen();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Изтрий Център" }));

    const dialog = screen.getByRole("dialog", { name: "Изтриване на квартал" });
    expect(
      within(dialog).getByText(
        'Сигурни ли сте, че искате да изтриете квартала "Център"? Това действие не може да бъде отменено.'
      )
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Отказ" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Изтрий Център" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedNames()).toContain("Център");
    expect(backend.all()).toHaveLength(3);
  });

  it("removes the neighborhood after confirmation", async () => {
    const { user, backend } = await renderScreen();
    await confirmDelete(user, "Център");

    await waitFor(() => expect(listedNames()).toEqual(["Лозенец", "Самара"]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(backend.all()).toEqual([LOZENETS, SAMARA]);
  });

  it("the dialog waits for the delete to finish, and can't be closed meanwhile", async () => {
    const { user } = await renderScreen();
    const release = holdRequests("delete", "*/api/admin/neighborhoods/:id");
    await confirmDelete(user, "Център");
    await user.keyboard("{Escape}");
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Изтрий" })).toBeDisabled();
    expect(listedNames()).toContain("Център");

    release();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(listedNames()).not.toContain("Център");
  });

  it("a neighborhood with listings is not deleted; the dialog closes and a message says why", async () => {
    const { user, backend } = await renderScreen(ALL, { usedIds: [CENTER.id] });
    await confirmDelete(user, "Център");
    await expectError("Не можете да изтриете квартал, който има свързани имоти");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedNames()).toContain("Център");
    expect(backend.find("Център")).toBeDefined();
  });

  it("after a server error the list stays and the error is shown, and deleting again works", async () => {
    const { user, backend } = await renderScreen();
    backend.failNext("DELETE", 500);
    await confirmDelete(user, "Център");
    await expectError("Грешка при изтриване на квартал");
    expect(listedNames()).toContain("Център");
    expect(backend.find("Център")).toBeDefined();
    await confirmDelete(user, "Център");

    await waitFor(() => expect(listedNames()).toEqual(["Лозенец", "Самара"]));
  });

  it("when the reload after a delete fails, the error is shown and the deleted neighborhood is gone from the list", async () => {
    const { user, backend } = await renderScreen();
    backend.failNext("GET", 500);
    await confirmDelete(user, "Център");
    await expectError(LOAD_FAILED);

    expect(listedNames()).toEqual(["Лозенец", "Самара"]);
    expect(backend.find("Център")).toBeUndefined();
  });

  it("deleting the neighborhood being edited closes its form", async () => {
    const { user, backend } = await renderScreen();
    await openEditForm(user, "Център");
    await confirmDelete(user, "Център");
    await waitFor(() => expect(listedNames()).toEqual(["Лозенец", "Самара"]));

    expect(editForm()).not.toBeInTheDocument();
    expect(backend.all()).toEqual([LOZENETS, SAMARA]);
  });
});
