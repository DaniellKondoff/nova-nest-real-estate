/**
 * Characterisation tests for the "Редактирай имот" admin screen.
 *
 * They pin down today's behaviour so the form can be refactored safely.
 * Rules: see PropertyForm.create.characterisation.test.tsx.
 * Tests named "quirk:" record current behaviour that we may change on purpose later.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { photo, property } from "@/test/fakes/properties-backend";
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
  choose,
  expectAlert,
  field,
  fill,
  openEditForm,
  pickPhotos,
  saveChanges,
  waitForLeaving,
  type User,
} from "@/test/property-form";

const HOUSE = property({
  id: 7,
  title_bg: "Къща с двор",
  title_en: "House with a yard",
  description_bg: "Двуетажна къща с голям двор и гараж.",
  description_en: "A two-storey house with a large yard.",
  address_bg: "ул. Бор 3",
  price_eur: 180000.5,
  price_bgn: 352050,
  operation_type: "rent",
  status: "under_offer",
  category_id: 4,
  neighborhood_id: 2,
  area_sqm: 210.5,
  rooms: 6,
  bedrooms: 4,
  bathrooms: 2,
  floor: 1,
  total_floors: 2,
  year_built: 1998,
  latitude: 42.4258,
  longitude: 25.6345,
});
const FRONT = photo({ id: 1, property_id: 7, alt_text_bg: "Фасада", is_primary: true, sort_order: 0 });
const YARD = photo({ id: 2, property_id: 7, sort_order: 1 });
const ROOF = photo({ id: 3, property_id: 7, sort_order: 2 });
const PHOTOS = [FRONT, YARD, ROOF];

const PHOTO_REQUIRED = "Моля, добавете поне една снимка";

const checkedFeatures = () =>
  screen.queryAllByRole("checkbox", { checked: true }).map((box) => box.closest("label")!.textContent);

const removeStoredPhoto = (user: User, position: number) =>
  user.click(screen.getByRole("button", { name: `Изтрий снимка ${position}` }));

describe("PropertyForm, edit – opening", () => {
  it("shows the stored values in every field", () => {
    openEditForm(HOUSE, { photos: PHOTOS, featureIds: [12, 15] });

    const labels = [TITLE, TITLE_EN, DESCRIPTION, DESCRIPTION_EN, ADDRESS, PRICE, AREA, ...LAYOUT_LABELS];
    expect(labels.map((label) => field(label).value)).toEqual([
      "Къща с двор",
      "House with a yard",
      "Двуетажна къща с голям двор и гараж.",
      "A two-storey house with a large yard.",
      "ул. Бор 3",
      "180000.5",
      "210.5",
      "6",
      "4",
      "2",
      "1",
      "2",
      "1998",
    ]);
    expect(screen.getByRole("radio", { name: "Наем" })).toBeChecked();
    expect(screen.getByLabelText(CATEGORY)).toHaveDisplayValue("Къща");
    expect(screen.getByLabelText(NEIGHBORHOOD)).toHaveDisplayValue("Опълченски");
    expect(checkedFeatures()).toEqual(["Тераса", "До парк"]);
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeEnabled();
  });

  it("shows missing values as empty fields", () => {
    openEditForm(property({ id: 7, description_bg: null, address_bg: null, price_eur: null }));

    for (const label of [TITLE_EN, DESCRIPTION, DESCRIPTION_EN, ADDRESS, PRICE, AREA, ...LAYOUT_LABELS]) {
      expect(field(label).value).toBe("");
    }
  });

  it("checks no feature when the property comes without a feature list", () => {
    openEditForm(HOUSE);

    expect(checkedFeatures()).toEqual([]);
  });

  it("opens a plot with its layout fields marked as optional", () => {
    openEditForm(property({ id: 7, category_id: 2 }));

    expect(screen.getByLabelText("Етаж (незадължително за парцел)")).toBeInTheDocument();
  });
});

describe("PropertyForm, edit – saving the property", () => {
  it("a save without changes keeps everything, and goes to the list", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS, featureIds: [12, 15] });
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.properties()).toEqual([HOUSE]);
    expect(backend.featureIdsOf(7)).toEqual([12, 15]);
    expect(backend.photosOf(7)).toEqual(PHOTOS);
    expect(backend.operations()).toEqual(["update"]);
    expect(screen.getByRole("status")).toHaveTextContent("Промените са запазени");
  });

  it("stores the changed fields", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    await fill(user, TITLE, "Къща с басейн");
    await fill(user, TITLE_EN, "");
    await fill(user, PRICE, "175000");
    await fill(user, "Спални", "");
    await user.click(screen.getByRole("radio", { name: "Продажба" }));
    await choose(user, NEIGHBORHOOD, "Лозенец");
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.properties()).toEqual([
      {
        ...HOUSE,
        title_bg: "Къща с басейн",
        title_en: null,
        price_eur: 175000,
        bedrooms: null,
        operation_type: "sale",
        neighborhood_id: 1,
      },
    ]);
  });

  it("stores the features that are checked now", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS, featureIds: [12, 15] });
    await user.click(screen.getByRole("checkbox", { name: "Тераса" }));
    await user.click(screen.getByRole("checkbox", { name: "Асансьор" }));
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.featureIdsOf(7)).toEqual([15, 16]);
  });

  it("keeps a stored 0, for example the ground floor", async () => {
    const GROUND_FLOOR = property({ id: 7, price_eur: 95000, area_sqm: 0, bedrooms: 0, bathrooms: 0, floor: 0 });
    const { user, backend, visited } = openEditForm(GROUND_FLOOR, { photos: PHOTOS });
    for (const label of [AREA, "Спални", "Бани", "Етаж"]) expect(field(label).value).toBe("0");
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.properties()).toEqual([GROUND_FLOOR]);
  });

  it("a stored listing without a price needs one before it can be saved", async () => {
    const { user, backend } = openEditForm(property({ id: 7, price_eur: null }), { photos: PHOTOS });
    await saveChanges(user);

    expect(await screen.findByText("Въведете цена")).toBeInTheDocument();
    expect(backend.operations()).toEqual([]);
  });

  it("a stored 0 in a value without a field stays", async () => {
    const ORIGIN = property({ id: 7, price_bgn: 0, latitude: 0, longitude: 0 });
    const { user, backend, visited } = openEditForm(ORIGIN, { photos: PHOTOS });
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.properties()).toEqual([ORIGIN]);
  });

  it("shows the server's message, stays on the page, and saving again works", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    backend.failNext("update");
    await removeStoredPhoto(user, 2);
    await saveChanges(user);
    await expectAlert("Грешка при обновяване на имот");
    expect(visited).toEqual([]);
    expect(backend.photosOf(7)).toEqual(PHOTOS);
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.photosOf(7)).toEqual([FRONT, ROOF]);
  });

  it("has its own message when the server gives none", async () => {
    const { user, backend } = openEditForm(HOUSE, { photos: PHOTOS });
    backend.failNext("update", 502, null);
    await saveChanges(user);

    await expectAlert("Грешка при обновяване на имота");
    expect(screen.getByRole("button", { name: "Запази промените" })).toBeEnabled();
  });

  it("shows that it is saving", async () => {
    const { user, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    const release = holdRequests("put", "*/api/admin/properties/7");
    await saveChanges(user);

    expect(await screen.findByRole("button", { name: "Запазване..." })).toBeDisabled();
    release();
    await waitForLeaving(visited);
  });
});

describe("PropertyForm, edit – saving the photos", () => {
  it("adds new photos after the kept ones, not as the main photo", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    await pickPhotos(user, "dvor.jpg", "garazh.jpg");
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.photosOf(7).slice(0, 3)).toEqual(PHOTOS);
    expect(backend.photosOf(7).slice(3)).toMatchObject([
      { sort_order: 3, is_primary: false, alt_text_bg: "Къща с двор" },
      { sort_order: 4, is_primary: false, alt_text_bg: "Къща с двор" },
    ]);
  });

  it("the first new photo becomes the main one when every old photo is removed", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: [FRONT, YARD] });
    await removeStoredPhoto(user, 1);
    await removeStoredPhoto(user, 1);
    await pickPhotos(user, "nova.jpg", "dvor.jpg");
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.photosOf(7).map((row) => [row.sort_order, row.is_primary])).toEqual([
      [0, true],
      [1, false],
    ]);
  });

  it("asks for a photo when every photo is removed, and stores nothing", async () => {
    const { user, backend } = openEditForm(HOUSE, { photos: [FRONT] });
    await removeStoredPhoto(user, 1);
    await saveChanges(user);

    await expectAlert(PHOTO_REQUIRED);
    expect(backend.operations()).toEqual([]);
  });

  it("removes a photo together with its file", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    await removeStoredPhoto(user, 2);
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.photosOf(7)).toEqual([FRONT, ROOF]);
    expect(backend.hasFile(YARD.url)).toBe(false);
    expect(backend.hasFile(ROOF.url)).toBe(true);
  });

  it("after the main photo is removed the next one takes its place, and new photos come last", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    await removeStoredPhoto(user, 1);
    expect(screen.getAllByText("Главна")).toHaveLength(1);
    await pickPhotos(user, "nova.jpg");
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.photosOf(7).map((row) => [row.sort_order, row.is_primary])).toEqual([
      [1, true],
      [2, false],
      [3, false],
    ]);
  });

  it("says so when removing photos fails, and saving again removes them", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    await removeStoredPhoto(user, 2);
    backend.failNext("removePhotos");
    await saveChanges(user);
    await expectAlert("Грешка при изтриване на снимките");
    expect(visited).toEqual([]);
    expect(backend.photosOf(7)).toEqual(PHOTOS);
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.photosOf(7)).toEqual([FRONT, ROOF]);
  });

  it("says so when storing new photos fails, and saving again stores them once", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    await pickPhotos(user, "dvor.jpg");
    backend.failNext("addPhotos");
    await saveChanges(user);
    await expectAlert("Грешка при запазване на снимките");
    expect(visited).toEqual([]);
    expect(backend.photosOf(7)).toEqual(PHOTOS);
    await saveChanges(user);
    await waitForLeaving(visited);

    expect(backend.photosOf(7)).toHaveLength(4);
  });

  it("a failed upload shows a message; the changed fields and the removed photos are stored by then", async () => {
    const { user, backend, visited } = openEditForm(HOUSE, { photos: PHOTOS });
    await fill(user, TITLE, "Къща с басейн");
    await removeStoredPhoto(user, 2);
    await pickPhotos(user, "dvor.jpg");
    backend.failNext("upload");
    await saveChanges(user);

    await expectAlert("Качването на изображение неуспешно. Опитайте отново.");
    expect(visited).toEqual([]);
    expect(backend.properties()[0].title_bg).toBe("Къща с басейн");
    expect(backend.photosOf(7)).toEqual([FRONT, ROOF]);
  });
});
