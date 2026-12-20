/**
 * Characterisation tests for the "Добави нов имот" admin screen.
 *
 * They pin down today's behaviour so the form can be refactored safely.
 * Rules (see the refactoring plan):
 * - talk to the form only as an admin would: roles, labels and visible Bulgarian text;
 * - the only fake is the backend (/api/admin/properties and Supabase Storage), checked by its stored state;
 * - no CSS classes, test ids, internal state, hooks or module mocks.
 * Tests named "quirk:" record current behaviour that we may change on purpose later.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@/test/fakes/properties-backend";
import { holdRequests } from "@/test/hold-requests";
import {
  ADDRESS,
  AREA,
  CATEGORY,
  DESCRIPTION,
  DESCRIPTION_EN,
  LAYOUT_LABELS,
  NEIGHBORHOOD,
  PRICE,
  TITLE,
  TITLE_EN,
  VALID,
  choose,
  enter,
  expectAlert,
  expectMessage,
  expectNoMessage,
  field,
  fill,
  fillRequired,
  openCreateForm,
  pickPhotos,
  save,
  waitForLeaving,
} from "@/test/property-form";

const TITLE_REQUIRED = "Въведете заглавие.";
const TITLE_TOO_LONG = "Максимум 200 символа";
const DESCRIPTION_TOO_SHORT = "Минимум 20 символа";
const DESCRIPTION_TOO_LONG = "Максимум 5000 символа";
const ADDRESS_REQUIRED = "Въведете адрес";
const PRICE_TOO_LOW = "Цената трябва да е поне 1 EUR";
const PRICE_REQUIRED = "Въведете цена";
const NEGATIVE_AREA = "Площта не може да е отрицателна";
const PHOTO_REQUIRED = "Моля, добавете поне една снимка";
const INVALID_DATA = "Невалидни данни";
const NOT_AN_INTEGER = "Въведете цяло число";
const PLOT_HINT = " (незадължително за парцел)";

const CATEGORY_PLACEHOLDER = "Изберете тип имот";
const NEIGHBORHOOD_PLACEHOLDER = "Изберете квартал";
const THIS_YEAR = new Date().getFullYear();

/** The message under a field, if it has one. A placeholder option has the same text as the message of its select. */
const messages = (text: string) => screen.queryAllByText(text).filter((element) => element.tagName !== "OPTION");

const optionsOf = (label: string) => within(screen.getByLabelText(label)).getAllByRole<HTMLOptionElement>("option");

describe("PropertyForm, create – the empty form", () => {
  it("has a section for every part of a listing", () => {
    openCreateForm();

    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Основна информация",
      "Местоположение и категория",
      "Детайли за имота",
      "Характеристики",
      "Снимки *",
    ]);
  });

  it("starts with empty fields that show an example", () => {
    openCreateForm();

    const examples = {
      [TITLE]: "Например: Тристаен апартамент в центъра",
      [TITLE_EN]: "Example: Three-room apartment in the center",
      [DESCRIPTION]: "Въведете подробно описание на имота...",
      [DESCRIPTION_EN]: "Enter detailed property description...",
      [ADDRESS]: "Например: ул. Цар Симеон Велики 15",
      [PRICE]: "50000",
      [AREA]: "85",
      "Брой стаи": "3",
      "Спални": "2",
      "Бани": "1",
      "Етаж": "3",
      "Общо етажи": "6",
      "Година на строителство": "2010",
    };
    for (const [label, example] of Object.entries(examples)) {
      expect(field(label).value).toBe("");
      expect(field(label)).toHaveAttribute("placeholder", example);
    }
  });

  it("starts as a sale, with no category, neighborhood, feature or message", () => {
    openCreateForm();

    const operation = within(screen.getByRole("radiogroup", { name: "Тип операция *" }));
    expect(operation.getByRole("radio", { name: "Продажба" })).toBeChecked();
    expect(operation.getByRole("radio", { name: "Наем" })).not.toBeChecked();
    expect(screen.getByLabelText(CATEGORY)).toHaveDisplayValue(CATEGORY_PLACEHOLDER);
    expect(screen.getByLabelText(NEIGHBORHOOD)).toHaveDisplayValue(NEIGHBORHOOD_PLACEHOLDER);
    for (const feature of screen.getAllByRole("checkbox")) expect(feature).not.toBeChecked();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("offers the given categories and neighborhoods, and no way back to the placeholder", () => {
    openCreateForm();

    expect(optionsOf(CATEGORY).map((option) => [option.text, option.disabled])).toEqual([
      [CATEGORY_PLACEHOLDER, true],
      ["Апартамент", false],
      ["Парцел", false],
      ["Парцели", false],
      ["Къща", false],
    ]);
    expect(optionsOf(NEIGHBORHOOD).map((option) => [option.text, option.disabled])).toEqual([
      [NEIGHBORHOOD_PLACEHOLDER, true],
      ["Лозенец", false],
      ["Опълченски", false],
    ]);
  });

  it("names its button 'Добави имот'", () => {
    openCreateForm();

    expect(screen.getByRole("button", { name: "Добави имот" })).toBeEnabled();
  });

  it("uses the button name the page gives", () => {
    openCreateForm({ submitLabel: "Публикувай" });

    expect(screen.getByRole("button", { name: "Публикувай" })).toBeEnabled();
  });
});

describe("PropertyForm, create – text and price rules", () => {
  it("requires every field marked with a star, and stores nothing", async () => {
    const { user, backend } = openCreateForm();
    await save(user);

    await expectMessage(TITLE_REQUIRED);
    expect(screen.getByText(DESCRIPTION_TOO_SHORT)).toBeInTheDocument();
    expect(screen.getByText(ADDRESS_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(PRICE_REQUIRED)).toBeInTheDocument();
    expect(messages(CATEGORY_PLACEHOLDER)).toHaveLength(1);
    expect(messages(NEIGHBORHOOD_PLACEHOLDER)).toHaveLength(1);
    expect(backend.operations()).toEqual([]);
    await choose(user, CATEGORY, "Къща");
    await waitFor(() => expect(messages(CATEGORY_PLACEHOLDER)).toEqual([]));
  });

  it.each([
    [TITLE, 3, TITLE_REQUIRED],
    [DESCRIPTION, 20, DESCRIPTION_TOO_SHORT],
    [ADDRESS, 3, ADDRESS_REQUIRED],
  ])("%s needs at least %i characters", async (label, minimum, message) => {
    const { user } = openCreateForm();
    await fill(user, label, "я".repeat(minimum - 1));
    await expectMessage(message);
    await user.paste("я");

    await expectNoMessage(message);
  });

  it.each([
    [TITLE, 200, TITLE_TOO_LONG],
    [TITLE_EN, 200, TITLE_TOO_LONG],
    [DESCRIPTION, 5000, DESCRIPTION_TOO_LONG],
    [DESCRIPTION_EN, 5000, DESCRIPTION_TOO_LONG],
  ])("%s allows at most %i characters", async (label, maximum, message) => {
    const { user } = openCreateForm();
    await fill(user, label, "я".repeat(maximum + 1));
    await expectMessage(message);
    await fill(user, label, "я".repeat(maximum));

    await expectNoMessage(message);
  });

  it("refuses a price under 1 euro", async () => {
    const { user } = openCreateForm();
    await fill(user, PRICE, "0.99");
    await expectMessage(PRICE_TOO_LOW);
    expect(field(PRICE)).toBeInvalid();
    await fill(user, PRICE, "1");

    await expectNoMessage(PRICE_TOO_LOW);
    expect(field(PRICE)).toBeValid();
  });

  it("accepts two decimals in the price and the area, and the browser refuses a third", async () => {
    const { user } = openCreateForm();
    await fill(user, PRICE, "50000.55");
    await fill(user, AREA, "85.55");
    expect(field(PRICE)).toBeValid();
    expect(field(AREA)).toBeValid();
    await fill(user, PRICE, "50000.555");
    await fill(user, AREA, "85.555");

    expect(field(PRICE)).toBeInvalid();
    expect(field(AREA)).toBeInvalid();
  });

  it("refuses a negative area", async () => {
    const { user } = openCreateForm();
    await fill(user, AREA, "-1");
    await expectMessage(NEGATIVE_AREA);
    await fill(user, AREA, "0");

    await expectNoMessage(NEGATIVE_AREA);
  });
});

describe("PropertyForm, create – rooms, floors and year", () => {
  it.each([
    ["Брой стаи", 1, 20, "Брой стаи"],
    ["Спални", 0, 10, "Брой спални"],
    ["Бани", 0, 10, "Брой бани"],
    ["Етаж", -5, 100, "Етажът"],
    ["Общо етажи", 1, 100, "Общо етажи"],
    ["Година на строителство", 1800, THIS_YEAR, "Година на строителство"],
  ])("accepts %s from %i to %i and says so otherwise", async (label, min, max, subject) => {
    const { user } = openCreateForm();
    const message = `${subject} трябва да е между ${min} и ${max}`;
    for (const [inside, outside] of [[min, min - 1], [max, max + 1]]) {
      await fill(user, label, String(outside));
      await expectMessage(message);
      expect(field(label)).toBeInvalid();
      await fill(user, label, String(inside));
      await expectNoMessage(message);
      expect(field(label)).toBeValid();
    }
  });

  it("a number out of range stops the save", async () => {
    const { user, backend } = openCreateForm();
    await fillRequired(user);
    await fill(user, "Брой стаи", "21");
    await save(user);

    expect(backend.operations()).toEqual([]);
  });

  it("refuses decimals in the layout fields", async () => {
    const { user } = openCreateForm();
    for (const label of LAYOUT_LABELS) {
      await fill(user, label, "2.5");
      await expectMessage(NOT_AN_INTEGER);
      await fill(user, label, "2");
      await expectNoMessage(NOT_AN_INTEGER);
    }
  });
});

describe("PropertyForm, create – plots", () => {
  it("marks the six layout fields as optional for a plot", async () => {
    const { user } = openCreateForm();
    for (const label of LAYOUT_LABELS) expect(screen.getByLabelText(label)).toBeInTheDocument();
    await choose(user, CATEGORY, "Парцел");

    for (const label of LAYOUT_LABELS) expect(screen.getByLabelText(label + PLOT_HINT)).toBeInTheDocument();
    expect(screen.getByLabelText(AREA)).toBeInTheDocument();
    await choose(user, CATEGORY, "Къща");
    for (const label of LAYOUT_LABELS) expect(screen.getByLabelText(label)).toBeInTheDocument();
  });

  it("choosing a plot removes the messages of the layout fields, and another category brings them back", async () => {
    const { user } = openCreateForm();
    for (const label of LAYOUT_LABELS) await fill(user, label, "2.5");
    expect(await screen.findAllByText(NOT_AN_INTEGER)).toHaveLength(6);
    await choose(user, CATEGORY, "Парцел");
    await expectNoMessage(NOT_AN_INTEGER);
    await choose(user, CATEGORY, "Апартамент");

    expect(await screen.findAllByText(NOT_AN_INTEGER)).toHaveLength(6);
  });

  it("a number out of range stops the save of a plot too", async () => {
    const { user, backend } = openCreateForm();
    await fillRequired(user, { category: "Парцел" });
    await fill(user, `Етаж${PLOT_HINT}`, "101");
    await save(user);

    expect(field(`Етаж${PLOT_HINT}`)).toBeInvalid();
    expect(backend.operations()).toEqual([]);
  });

  it("refuses decimal rooms of a plot too", async () => {
    const { user } = openCreateForm();
    await choose(user, CATEGORY, "Парцел");
    await fill(user, `Брой стаи${PLOT_HINT}`, "2.5");

    await expectMessage(NOT_AN_INTEGER);
  });

  it("a plot category with another Bulgarian name is still a plot", async () => {
    const { user } = openCreateForm({ categories: [{ ...CATEGORIES[1], name_bg: "Земя" }] });
    await choose(user, CATEGORY, "Земя");

    expect(screen.getByLabelText(`Брой стаи${PLOT_HINT}`)).toBeInTheDocument();
  });
});

describe("PropertyForm, create – saving", () => {
  it("stores every field, the features and the photos, then goes to the list", async () => {
    const { user, backend, visited } = openCreateForm();
    await fillRequired(user, { photos: ["hol.jpg", "kuhnya.jpg", "banya.png"] });
    enter({
      [TITLE_EN]: "Three-room apartment",
      [DESCRIPTION_EN]: "A large apartment by the park.",
      [AREA]: "85.5",
      "Брой стаи": "3",
      "Спални": "2",
      "Бани": "1",
      "Етаж": "4",
      "Общо етажи": "8",
      "Година на строителство": "2010",
    });
    await user.click(screen.getByRole("radio", { name: "Наем" }));
    await user.click(screen.getByRole("checkbox", { name: "Гараж" }));
    await user.click(screen.getByRole("checkbox", { name: "Климатик" }));
    await save(user);
    await waitForLeaving(visited);

    expect(backend.properties()).toHaveLength(1);
    expect(backend.properties()[0]).toMatchObject({
      title_bg: VALID.title,
      title_en: "Three-room apartment",
      description_bg: VALID.description,
      description_en: "A large apartment by the park.",
      address_bg: VALID.address,
      price_eur: 95000,
      operation_type: "rent",
      status: "available",
      category_id: 1,
      neighborhood_id: 1,
      area_sqm: 85.5,
      rooms: 3,
      bedrooms: 2,
      bathrooms: 1,
      floor: 4,
      total_floors: 8,
      year_built: 2010,
      latitude: null,
      longitude: null,
    });
    expect(backend.featureIdsOf(1)).toEqual([14, 13]);
    expect(backend.photosOf(1).map((photo) => [photo.sort_order, photo.is_primary, photo.alt_text_bg])).toEqual([
      [0, true, VALID.title],
      [1, false, VALID.title],
      [2, false, VALID.title],
    ]);
    expect(backend.photosOf(1).map((photo) => photo.url.split(".").pop())).toEqual(["jpg", "jpg", "png"]);
    for (const photo of backend.photosOf(1)) expect(backend.hasFile(photo.url)).toBe(true);
  });

  it("stores empty optional fields as nothing", async () => {
    const { user, backend, visited } = openCreateForm();
    await fillRequired(user);
    await save(user);
    await waitForLeaving(visited);

    expect(backend.properties()[0]).toMatchObject({
      title_en: null,
      description_en: null,
      operation_type: "sale",
      status: "available",
      area_sqm: null,
      rooms: null,
      bedrooms: null,
      bathrooms: null,
      floor: null,
      total_floors: null,
      year_built: null,
    });
    expect(backend.featureIdsOf(1)).toEqual([]);
  });

  it("a feature clicked twice is not stored", async () => {
    const { user, backend, visited } = openCreateForm();
    await fillRequired(user);
    await user.click(screen.getByRole("checkbox", { name: "Тераса" }));
    await user.click(screen.getByRole("checkbox", { name: "Асансьор" }));
    await user.click(screen.getByRole("checkbox", { name: "Тераса" }));
    expect(screen.getByRole("checkbox", { name: "Тераса" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Асансьор" })).toBeChecked();
    await save(user);
    await waitForLeaving(visited);

    expect(backend.featureIdsOf(1)).toEqual([16]);
  });

  it("asks for a photo and stores nothing without one", async () => {
    const { user, backend } = openCreateForm();
    await fillRequired(user, { photos: [] });
    await save(user);

    await expectAlert(PHOTO_REQUIRED);
    expect(screen.getByRole("button", { name: "Добави имот" })).toBeEnabled();
    expect(backend.operations()).toEqual([]);
  });

  it("quirk: the request for a photo stays after adding one, until the next save", async () => {
    const { user, visited } = openCreateForm();
    await fillRequired(user, { photos: [] });
    await save(user);
    await expectAlert(PHOTO_REQUIRED);
    await pickPhotos(user, "hol.jpg");
    expect(screen.getByText(PHOTO_REQUIRED)).toBeInTheDocument();
    await save(user);
    await waitForLeaving(visited);

    expect(screen.queryByText(PHOTO_REQUIRED)).not.toBeInTheDocument();
  });

  it("shows that it is saving, and can't be saved twice meanwhile", async () => {
    const { user, visited } = openCreateForm();
    const release = holdRequests("post", "*/api/admin/properties");
    await fillRequired(user);
    await save(user);

    expect(await screen.findByRole("button", { name: "Запазване..." })).toBeDisabled();
    expect(visited).toEqual([]);
    release();
    await waitForLeaving(visited);
  });

  it("says that the property is added, and can't be saved again while the list loads", async () => {
    const { user, visited } = openCreateForm();
    await fillRequired(user);
    await save(user);
    await waitForLeaving(visited);

    expect(screen.getByRole("status")).toHaveTextContent("Имотът е добавен");
    expect(screen.getByRole("button", { name: "Добави имот" })).toBeDisabled();
  });
});

describe("PropertyForm, create – failures", () => {
  it("shows the server's message, keeps the values, and saving again works", async () => {
    const { user, backend, visited } = openCreateForm();
    await fillRequired(user);
    backend.failNext("create");
    await save(user);
    await expectAlert("Грешка при създаване на имот");
    expect(field(TITLE).value).toBe(VALID.title);
    expect(visited).toEqual([]);
    await save(user);
    await waitForLeaving(visited);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(backend.properties()).toHaveLength(1);
  });

  it("has its own message when the server gives none", async () => {
    const { user, backend } = openCreateForm();
    await fillRequired(user);
    backend.failNext("create", 502, null);
    await save(user);

    await expectAlert("Грешка при запазване на имота");
  });

  it("quirk: without a connection it shows the browser's English message", async () => {
    const { user, backend } = openCreateForm();
    await fillRequired(user);
    backend.failNext("create", 0);
    await save(user);

    await expectAlert("Failed to fetch");
  });

  it("stores a basement floor", async () => {
    const { user, backend, visited } = openCreateForm();
    await fillRequired(user);
    await fill(user, "Етаж", "-1");
    await save(user);
    await waitForLeaving(visited);

    expect(backend.properties()[0].floor).toBe(-1);
  });

  it("shows what the server finds wrong under the field, until the field changes", async () => {
    const { user, backend, visited } = openCreateForm();
    await fillRequired(user);
    backend.refuseNext("create", [["address_bg", "Няма такъв адрес"]]);
    await save(user);
    await expectAlert(INVALID_DATA);
    await expectMessage("Няма такъв адрес");
    await fill(user, ADDRESS, "ул. Бор 3");
    await expectNoMessage("Няма такъв адрес");
    await save(user);

    await waitForLeaving(visited);
  });

  it.each([
    ["an upload", "upload", "Качването на изображение неуспешно. Опитайте отново."],
    ["storing the photos", "addPhotos", "Грешка при запазване на снимките"],
  ] as const)("when %s fails nothing of the property stays, and saving again adds it once", async (_, operation, message) => {
    const { user, backend, visited } = openCreateForm();
    await fillRequired(user);
    backend.failNext(operation);
    await save(user);
    await expectAlert(message);
    expect(visited).toEqual([]);
    expect(backend.properties()).toEqual([]);
    await save(user);
    await waitForLeaving(visited);

    expect(backend.properties()).toHaveLength(1);
    expect(backend.photosOf(backend.properties()[0].id)).toHaveLength(1);
  });

  it("says that the property stays without photos when it can't be taken back", async () => {
    const { user, backend } = openCreateForm();
    await fillRequired(user);
    backend.failNext("addPhotos");
    backend.failNext("delete");
    await save(user);

    await expectAlert(
      "Грешка при запазване на снимките. Имотът остана в списъка без снимки. Добавете ги оттам, вместо да запазвате отново."
    );
    expect(backend.properties()).toHaveLength(1);
  });
});
