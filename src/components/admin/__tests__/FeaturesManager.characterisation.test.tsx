/**
 * Characterisation tests for the "Характеристики" admin screen.
 *
 * They pin down today's behaviour so the screen can be refactored safely.
 * Rules (see the refactoring plan):
 * - talk to the screen only as an admin would: roles, labels and visible Bulgarian text;
 * - the only fake is the HTTP backend (/api/admin/features), checked by its stored state;
 * - no CSS classes, test ids, internal state, hooks or module mocks.
 * Tests named "quirk:" record current behaviour that we may change on purpose later.
 */
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import FeaturesManager from "@/components/admin/FeaturesManager";
import { feature, installFeaturesBackend, type StoredFeature } from "@/test/fakes/features-backend";
import { holdRequests } from "@/test/hold-requests";

const PARKING = feature({
  id: 1,
  name_bg: "Паркинг",
  name_en: "Parking",
  category: "exterior",
  icon: "car",
  sort_order: 1,
  created_at: "2026-01-03T00:00:00Z",
});
const ELEVATOR = feature({
  id: 2,
  name_bg: "Асансьор",
  name_en: "Elevator",
  category: "building",
  sort_order: 2,
  created_at: "2026-01-01T00:00:00Z",
});
const AIRCON = feature({
  id: 3,
  name_bg: "климатик",
  category: "interior",
  is_active: false,
  sort_order: 3,
  created_at: "2026-01-02T00:00:00Z",
});
const BRICK = feature({
  id: 4,
  name_bg: "Тухла",
  name_en: "Brick",
  category: "buildingType",
  sort_order: 4,
  created_at: "2026-01-04T00:00:00Z",
});
const GARDEN = feature({
  id: 5,
  name_bg: "Градина",
  category: "exterior",
  sort_order: 5,
  created_at: "2026-01-05T00:00:00Z",
});
const ALL = [PARKING, ELEVATOR, AIRCON, BRICK];

/** user-event waits for a timer between steps, about 15 ms each on Windows. The screen has no timing of its own, so skip it. */
const setupUser = () => userEvent.setup({ delay: null });

async function renderScreen(seed: StoredFeature[] = ALL, options?: { usedIds?: number[] }) {
  const backend = installFeaturesBackend(seed, options);
  const user = setupUser();
  renderManager();
  await screen.findByRole("table");
  return { backend, user };
}

/** The admin layout shows the error messages, so the screen needs its provider. */
const renderManager = () => render(<FeaturesManager />, { wrapper: AdminToastProvider });

const expectError = async (message: string) =>
  expect((await screen.findByRole("alert")).textContent).toBe(message);

/** Names of the listed features, top to bottom. */
function listedNames(): string[] {
  return screen
    .queryAllByRole("button", { name: /^Редактирай / })
    .map((button) => button.getAttribute("aria-label")!.replace(/^Редактирай /, ""));
}

const rowOf = (name: string) =>
  screen.getAllByRole("row").find((row) => within(row).queryByText(name, { exact: true }))!;

const waitForList = () => screen.findByRole("table");

/**
 * Sets the sort order field to a value in one go, like selecting its text and pasting in a browser.
 * (jsdom has no text selection in number inputs, so user-event can't type a minus sign there.)
 */
function enterSortOrder(value: string) {
  fireEvent.change(screen.getByLabelText("Сортиращ ред"), { target: { value } });
}

async function openCreateForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Добави характеристика" }));
  return screen.getByRole("heading", { name: "Нова характеристика" });
}

describe("FeaturesManager – loading and list", () => {
  it("shows a loading message until the list arrives", async () => {
    installFeaturesBackend(ALL);
    renderManager();
    expect(screen.getByText("Зареждане...")).toBeInTheDocument();
    await waitForList();
    expect(screen.queryByText("Зареждане...")).not.toBeInTheDocument();
  });

  it("lists features in server order with their details", async () => {
    await renderScreen();
    expect(listedNames()).toEqual(["Паркинг", "Асансьор", "климатик", "Тухла"]);

    const parking = within(rowOf("Паркинг"));
    expect(parking.getByText("Parking")).toBeInTheDocument();
    expect(parking.getByText("Екстериор")).toBeInTheDocument();
    expect(parking.getByText("1")).toBeInTheDocument();
    expect(parking.getByRole("button", { name: "Активна" })).toBeInTheDocument();

    const aircon = within(rowOf("климатик"));
    expect(aircon.getByText("Интериор")).toBeInTheDocument();
    expect(aircon.getByRole("button", { name: "Неактивна" })).toBeInTheDocument();

    expect(within(rowOf("Асансьор")).getByText("Сграда")).toBeInTheDocument();
    expect(within(rowOf("Тухла")).getByText("Тип сграда")).toBeInTheDocument();
  });

  it("names every column of the table", async () => {
    await renderScreen();

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Икона",
      "Име (български)",
      "Име (английски)",
      "Категория",
      "Сортиращ ред",
      "Статус",
      "Действия",
    ]);
  });

  it("shows the icon name, or a dash when there is no icon or English name", async () => {
    await renderScreen();
    expect(within(rowOf("Паркинг")).getByText("car")).toBeInTheDocument();
    // климатик has neither icon nor English name
    expect(within(rowOf("климатик")).getAllByText("—")).toHaveLength(2);
  });

  it("says there are no features when the list is empty", async () => {
    await renderScreen([]);
    expect(screen.getByText("Няма създадени характеристики")).toBeInTheDocument();
  });

  it("a failed load shows the error above the empty list", async () => {
    const backend = installFeaturesBackend(ALL);
    backend.failNext("GET", 500);
    renderManager();
    expect(await screen.findByText("Няма създадени характеристики")).toBeInTheDocument();
    await expectError("Грешка");
  });
});

describe("FeaturesManager – filter and sort", () => {
  it("lists every category with its count in the filter", async () => {
    await renderScreen();
    const filter = screen.getByLabelText("Филтър по категория:");
    const options = within(filter)
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(options).toEqual([
      "Всички категории (4)",
      "Интериор (1)",
      "Екстериор (1)",
      "Сграда (1)",
      "Локация (0)",
      "Тип сграда (1)",
    ]);
  });

  it("filters by category and updates the counter", async () => {
    const { user } = await renderScreen();
    expect(screen.getByText("Показване на 4 от 4 характеристики")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Филтър по категория:"), "Екстериор (1)");

    expect(listedNames()).toEqual(["Паркинг"]);
    expect(screen.getByText("Показване на 1 от 4 характеристики")).toBeInTheDocument();
  });

  it("says when no feature matches the filter", async () => {
    const { user } = await renderScreen();
    await user.selectOptions(screen.getByLabelText("Филтър по категория:"), "Локация (0)");
    expect(screen.getByText("Няма характеристики, отговарящи на филтъра")).toBeInTheDocument();
  });

  it("sorts by name ignoring case, and the arrow flips the direction", async () => {
    const { user } = await renderScreen();
    await user.selectOptions(screen.getByLabelText("Сортиране по:"), "Име (български)");
    expect(listedNames()).toEqual(["Асансьор", "климатик", "Паркинг", "Тухла"]);

    await user.click(screen.getByRole("button", { name: "↑" }));
    expect(listedNames()).toEqual(["Тухла", "Паркинг", "климатик", "Асансьор"]);
    expect(screen.getByRole("button", { name: "↓" })).toBeInTheDocument();
  });

  it("quirk: sorting by category follows the internal category key, not the Bulgarian label", async () => {
    const { user } = await renderScreen();
    await user.selectOptions(screen.getByLabelText("Сортиране по:"), "Категория");
    // building, buildingType, exterior, interior
    expect(listedNames()).toEqual(["Асансьор", "Тухла", "Паркинг", "климатик"]);
  });

  it("sorts by creation date", async () => {
    const { user } = await renderScreen();
    await user.selectOptions(screen.getByLabelText("Сортиране по:"), "Дата на създаване");
    expect(listedNames()).toEqual(["Асансьор", "климатик", "Паркинг", "Тухла"]);
  });

  it("offers 'Изчисти филтри' only when filter or sort differ from the default, and it resets both", async () => {
    const { user } = await renderScreen();
    expect(screen.queryByRole("button", { name: "Изчисти филтри" })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Филтър по категория:"), "Сграда (1)");
    await user.selectOptions(screen.getByLabelText("Сортиране по:"), "Име (български)");
    await user.click(screen.getByRole("button", { name: "↑" }));
    await user.click(screen.getByRole("button", { name: "Изчисти филтри" }));

    expect(listedNames()).toEqual(["Паркинг", "Асансьор", "климатик", "Тухла"]);
    expect(screen.getByLabelText("Филтър по категория:")).toHaveDisplayValue("Всички категории (4)");
    expect(screen.getByLabelText("Сортиране по:")).toHaveDisplayValue("Сортиращ ред");
    expect(screen.getByRole("button", { name: "↑" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Изчисти филтри" })).not.toBeInTheDocument();
  });

  it("keeps the chosen filter and sort after a change is saved", async () => {
    const { user } = await renderScreen();
    await user.selectOptions(screen.getByLabelText("Филтър по категория:"), "Сграда (1)");
    await user.click(within(rowOf("Асансьор")).getByRole("button", { name: "Активна" }));

    await waitFor(() => expect(within(rowOf("Асансьор")).getByRole("button", { name: "Неактивна" })).toBeInTheDocument());
    expect(listedNames()).toEqual(["Асансьор"]);
    expect(screen.getByLabelText("Филтър по категория:")).toHaveDisplayValue("Сграда (1)");
  });

  it("the direction button says which way the list is sorted, and a second click goes back", async () => {
    const { user } = await renderScreen();
    expect(screen.getByRole("button", { name: "↑" })).toHaveAccessibleDescription("Сортиране възходящо");

    await user.click(screen.getByRole("button", { name: "↑" }));
    expect(screen.getByRole("button", { name: "↓" })).toHaveAccessibleDescription("Сортиране низходящо");
    expect(listedNames()).toEqual(["Тухла", "климатик", "Асансьор", "Паркинг"]);

    await user.click(screen.getByRole("button", { name: "↓" }));
    expect(screen.getByRole("button", { name: "↑" })).toHaveAccessibleDescription("Сортиране възходящо");
    expect(listedNames()).toEqual(["Паркинг", "Асансьор", "климатик", "Тухла"]);
  });

  it("offers 'Изчисти филтри' when only the category filter is set", async () => {
    const { user } = await renderScreen();
    await user.selectOptions(screen.getByLabelText("Филтър по категория:"), "Сграда (1)");

    expect(screen.getByRole("button", { name: "Изчисти филтри" })).toBeInTheDocument();
  });

  it("offers 'Изчисти филтри' when only the sort field is changed", async () => {
    const { user } = await renderScreen();
    await user.selectOptions(screen.getByLabelText("Сортиране по:"), "Име (български)");

    expect(screen.getByRole("button", { name: "Изчисти филтри" })).toBeInTheDocument();
  });

  it("offers 'Изчисти филтри' when only the sort direction is changed", async () => {
    const { user } = await renderScreen();
    await user.click(screen.getByRole("button", { name: "↑" }));

    expect(screen.getByRole("button", { name: "Изчисти филтри" })).toBeInTheDocument();
  });

  it("keeps features of the same category in server order, in both directions", async () => {
    const { user } = await renderScreen([PARKING, ELEVATOR, GARDEN]);
    await user.selectOptions(screen.getByLabelText("Сортиране по:"), "Категория");
    expect(listedNames()).toEqual(["Асансьор", "Паркинг", "Градина"]);

    await user.click(screen.getByRole("button", { name: "↑" }));
    expect(listedNames()).toEqual(["Паркинг", "Градина", "Асансьор"]);
  });
});

describe("FeaturesManager – create", () => {
  it("opens an empty form with defaults", async () => {
    const { user } = await renderScreen();
    expect(screen.queryByRole("heading", { name: "Нова характеристика" })).not.toBeInTheDocument();

    await openCreateForm(user);

    expect(screen.getByLabelText("Име (български) *")).toHaveValue("");
    expect(screen.getByLabelText("Име (английски)")).toHaveValue("");
    expect(screen.getByLabelText("Категория *")).toHaveDisplayValue("Интериор");
    expect(screen.getByLabelText("Икона (Lucide)")).toHaveValue("");
    expect(screen.getByLabelText("Сортиращ ред")).toHaveValue(0);
    expect(screen.getByLabelText("Активна характеристика")).toBeChecked();
    expect(screen.getByRole("button", { name: "Създай характеристика" })).toBeInTheDocument();
  });

  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
  ])("requires a Bulgarian name (%s) and stores nothing", async (_label, name) => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    if (name) await user.type(screen.getByLabelText("Име (български) *"), name);
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));

    expect(screen.getByText("Българското име е задължително")).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("rejects a Bulgarian name over 100 characters and accepts exactly 100", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    const name = screen.getByLabelText("Име (български) *");

    await user.click(name);
    await user.paste("а".repeat(101));
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));
    expect(screen.getByText("Българското име не може да бъде повече от 100 символа")).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);

    await user.type(name, "{Backspace}");
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));
    await waitFor(() => expect(backend.all()).toHaveLength(1));
  });

  it("quirk: a negative sort order is stopped by the browser's own min=0 check, before the screen's validation", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await user.type(screen.getByLabelText("Име (български) *"), "Гараж");
    enterSortOrder("-1");
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));

    expect(screen.getByLabelText("Сортиращ ред")).toBeInvalid();
    // The screen's own message ("Сортиращият ред не може да бъде отрицателен") is never reached.
    expect(screen.queryByText("Сортиращият ред не може да бъде отрицателен")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Нова характеристика" })).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("clears a field's error only when that field is edited", async () => {
    const { user } = await renderScreen([]);
    await openCreateForm(user);
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));
    expect(screen.getByText("Българското име е задължително")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Име (английски)"), "Garage");
    expect(screen.getByText("Българското име е задължително")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Име (български) *"), "Г");
    expect(screen.queryByText("Българското име е задължително")).not.toBeInTheDocument();
  });

  it("stores a non-numeric sort order as 0", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await user.type(screen.getByLabelText("Име (български) *"), "Гараж");
    await user.clear(screen.getByLabelText("Сортиращ ред"));
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));

    await waitFor(() => expect(backend.find("Гараж")).toMatchObject({ sort_order: 0 }));
  });

  it("stores a valid feature, lists it and closes the form", async () => {
    const { user, backend } = await renderScreen([PARKING]);
    await openCreateForm(user);
    await user.type(screen.getByLabelText("Име (български) *"), "Гараж");
    await user.type(screen.getByLabelText("Име (английски)"), "Garage");
    await user.selectOptions(screen.getByLabelText("Категория *"), "Сграда");
    await user.type(screen.getByLabelText("Икона (Lucide)"), "warehouse");
    enterSortOrder("5");
    await user.click(screen.getByLabelText("Активна характеристика"));
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));

    await waitFor(() => expect(listedNames()).toEqual(["Паркинг", "Гараж"]));
    expect(backend.find("Гараж")).toMatchObject({
      name_en: "Garage",
      category: "building",
      icon: "warehouse",
      sort_order: 5,
      is_active: false,
    });
    expect(screen.queryByRole("heading", { name: "Нова характеристика" })).not.toBeInTheDocument();
    expect(within(rowOf("Гараж")).getByRole("button", { name: "Неактивна" })).toBeInTheDocument();
  });

  it("stores empty optional fields as empty (shown as a dash)", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await user.type(screen.getByLabelText("Име (български) *"), "Гараж");
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));

    await waitFor(() => expect(backend.find("Гараж")).toMatchObject({ name_en: null, icon: null }));
    expect(await screen.findAllByText("—")).toHaveLength(2);
  });

  it("when the server rejects the save, the form stays open with the values and shows the error", async () => {
    const { user, backend } = await renderScreen([]);
    backend.failNext("POST", 500);
    await openCreateForm(user);
    await user.type(screen.getByLabelText("Име (български) *"), "Гараж");
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));

    await expectError("Грешка");
    expect(screen.getByLabelText("Име (български) *")).toHaveValue("Гараж");
    expect(screen.getByRole("heading", { name: "Нова характеристика" })).toBeInTheDocument();
    expect(backend.all()).toHaveLength(0);
  });

  it("cancel closes the form and reopening starts empty", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await user.type(screen.getByLabelText("Име (български) *"), "Гараж");
    await user.click(screen.getByRole("button", { name: "Отказ" }));

    expect(screen.queryByRole("heading", { name: "Нова характеристика" })).not.toBeInTheDocument();
    await openCreateForm(user);
    expect(screen.getByLabelText("Име (български) *")).toHaveValue("");
    expect(backend.all()).toHaveLength(0);
  });

  it("stores the form's defaults when only the Bulgarian name is filled in", async () => {
    const { user, backend } = await renderScreen([]);
    await openCreateForm(user);
    await user.type(screen.getByLabelText("Име (български) *"), "Гараж");
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));

    await waitFor(() =>
      expect(backend.find("Гараж")).toMatchObject({ category: "interior", sort_order: 0, is_active: true })
    );
  });

  it("when the reload after a save fails, the form closes, the old list stays and the error is shown", async () => {
    const { user, backend } = await renderScreen([PARKING]);
    backend.failNext("GET", 500);
    await openCreateForm(user);
    await user.type(screen.getByLabelText("Име (български) *"), "Гараж");
    await user.click(screen.getByRole("button", { name: "Създай характеристика" }));

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Нова характеристика" })).not.toBeInTheDocument();
      expect(listedNames()).toEqual(["Паркинг"]);
    });
    expect(backend.find("Гараж")).toBeDefined();
    await expectError("Грешка");
  });
});

describe("FeaturesManager – edit", () => {
  it("opens the form prefilled with the feature", async () => {
    const { user } = await renderScreen();
    await user.click(screen.getByRole("button", { name: "Редактирай Паркинг" }));

    expect(screen.getByRole("heading", { name: "Редактиране на характеристика" })).toBeInTheDocument();
    expect(screen.getByLabelText("Име (български) *")).toHaveValue("Паркинг");
    expect(screen.getByLabelText("Име (английски)")).toHaveValue("Parking");
    expect(screen.getByLabelText("Категория *")).toHaveDisplayValue("Екстериор");
    expect(screen.getByLabelText("Икона (Lucide)")).toHaveValue("car");
    expect(screen.getByLabelText("Сортиращ ред")).toHaveValue(1);
    expect(screen.getByLabelText("Активна характеристика")).toBeChecked();
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeInTheDocument();
  });

  it("saves the changes, and a cleared English name becomes empty", async () => {
    const { user, backend } = await renderScreen();
    await user.click(screen.getByRole("button", { name: "Редактирай Паркинг" }));
    const name = screen.getByLabelText("Име (български) *");
    await user.clear(name);
    await user.type(name, "Подземен паркинг");
    await user.clear(screen.getByLabelText("Име (английски)"));
    await user.click(screen.getByRole("button", { name: "Запази промените" }));

    await waitFor(() => expect(listedNames()).toContain("Подземен паркинг"));
    expect(backend.find("Подземен паркинг")).toMatchObject({ id: 1, name_en: null, category: "exterior" });
    expect(backend.all()).toHaveLength(4);
    expect(screen.queryByRole("heading", { name: "Редактиране на характеристика" })).not.toBeInTheDocument();
    expect(within(rowOf("Подземен паркинг")).getByText("—")).toBeInTheDocument();
  });

  it("'Добави характеристика' while editing opens an empty form", async () => {
    const { user } = await renderScreen();
    await user.click(screen.getByRole("button", { name: "Редактирай Паркинг" }));

    expect(await openCreateForm(user)).toBeInTheDocument();
    expect(screen.getByLabelText("Име (български) *")).toHaveValue("");
  });

  it("can't be saved again while a save is under way", async () => {
    const { user } = await renderScreen();
    const release = holdRequests("put", "*/api/admin/features/:id");
    await user.click(screen.getByRole("button", { name: "Редактирай Паркинг" }));
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Запази промените" }));
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeDisabled();

    release();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Запази промените" })).not.toBeInTheDocument());
  });

  it("shows a missing English name and icon as empty fields", async () => {
    const { user } = await renderScreen();
    await user.click(screen.getByRole("button", { name: "Редактирай климатик" }));

    expect(screen.getByLabelText("Име (английски)")).toHaveValue("");
    expect(screen.getByLabelText("Икона (Lucide)")).toHaveValue("");
    expect(screen.getByLabelText("Активна характеристика")).not.toBeChecked();
  });
});

describe("FeaturesManager – activation", () => {
  it("toggles a feature between active and inactive", async () => {
    const { user, backend } = await renderScreen();

    await user.click(within(rowOf("Паркинг")).getByRole("button", { name: "Активна" }));
    await waitFor(() => expect(within(rowOf("Паркинг")).getByRole("button", { name: "Неактивна" })).toBeInTheDocument());
    expect(backend.find("Паркинг")!.is_active).toBe(false);

    await user.click(within(rowOf("Паркинг")).getByRole("button", { name: "Неактивна" }));
    await waitFor(() => expect(within(rowOf("Паркинг")).getByRole("button", { name: "Активна" })).toBeInTheDocument());
    expect(backend.find("Паркинг")!.is_active).toBe(true);
  });

  it("a failed change leaves the feature as it was and shows the error, and clicking again works", async () => {
    const { user, backend } = await renderScreen();
    backend.failNext("PUT", 500);
    await user.click(within(rowOf("Паркинг")).getByRole("button", { name: "Активна" }));
    await expectError("Грешка");
    expect(within(rowOf("Паркинг")).getByRole("button", { name: "Активна" })).toBeInTheDocument();
    expect(backend.find("Паркинг")!.is_active).toBe(true);

    await user.click(within(rowOf("Паркинг")).getByRole("button", { name: "Активна" }));
    await waitFor(() => expect(within(rowOf("Паркинг")).getByRole("button", { name: "Неактивна" })).toBeInTheDocument());
    expect(backend.find("Паркинг")!.is_active).toBe(false);
  });
});

describe("FeaturesManager – delete", () => {
  it("asks for confirmation; cancel and Escape keep the feature", async () => {
    const { user, backend } = await renderScreen();
    await user.click(screen.getByRole("button", { name: "Изтрий Паркинг" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Изтриване на характеристика")).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Сигурни ли сте, че искате да изтриете характеристиката "Паркинг"? Това действие не може да бъде отменено.'
      )
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Отказ" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Изтрий Паркинг" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    expect(listedNames()).toContain("Паркинг");
    expect(backend.find("Паркинг")).toBeDefined();
  });

  it("removes the feature after confirmation", async () => {
    const { user, backend } = await renderScreen();
    await user.click(screen.getByRole("button", { name: "Изтрий Паркинг" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Изтрий" }));

    await waitFor(() => expect(listedNames()).toEqual(["Асансьор", "климатик", "Тухла"]));
    expect(backend.find("Паркинг")).toBeUndefined();
  });

  it("the dialog waits for the delete to finish, and can't be closed meanwhile", async () => {
    const { user } = await renderScreen();
    const release = holdRequests("delete", "*/api/admin/features/:id");
    await user.click(screen.getByRole("button", { name: "Изтрий Паркинг" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Изтрий" }));
    await user.keyboard("{Escape}");
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Изтрий" })).toBeDisabled();
    expect(listedNames()).toContain("Паркинг");

    release();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(listedNames()).not.toContain("Паркинг");
  });

  it("a feature used by properties is not deleted and a message says why", async () => {
    const { user, backend } = await renderScreen(ALL, { usedIds: [PARKING.id] });
    await user.click(screen.getByRole("button", { name: "Изтрий Паркинг" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Изтрий" }));

    await expectError("Не можете да изтриете характеристика, която се използва в имоти");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedNames()).toContain("Паркинг");
    expect(backend.find("Паркинг")).toBeDefined();
  });
});
