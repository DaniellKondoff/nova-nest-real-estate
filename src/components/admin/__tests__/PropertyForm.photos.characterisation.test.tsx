/**
 * Characterisation tests for the photo picker and the features of the property form.
 *
 * They pin down today's behaviour so the form can be refactored safely.
 * Rules: see PropertyForm.create.characterisation.test.tsx.
 * Tests named "quirk:" record current behaviour that we may change on purpose later.
 */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { photo, property } from "@/test/fakes/properties-backend";
import {
  addPhotos,
  expectAlert,
  fillRequired,
  groupHeadings,
  jpg,
  openCreateForm,
  openEditForm,
  pickPhotos,
  save,
  waitForLeaving,
} from "@/test/property-form";

const DROP_HERE = "Плъзнете снимки тук или кликнете за избор";
const COMPRESSING = "Компресиране на снимки...";
const FIRST_IS_MAIN = "Първата нова снимка ще стане главната.";
const WRONG_TYPE = "Невалиден тип на файл (jpg, jpeg, png, webp).";
const TOO_BIG = "Файлът е твърде голям (макс. 5MB).";
const KB = 1024;
const MB = 1024 * KB;

const sized = (name: string, bytes: number) => new File([new Uint8Array(bytes)], name, { type: "image/jpeg" });
const gif = new File(["x"], "plan.gif", { type: "image/gif" });
const numbered = (count: number) => Array.from({ length: count }, (_, index) => `snimka-${index + 1}.jpg`);

/** Opens the edit form of a property with this many stored photos, the first one as the main photo. */
const openWithStoredPhotos = (count: number) =>
  openEditForm(property({ id: 7 }), {
    photos: Array.from({ length: count }, (_, index) =>
      photo({ id: index + 1, property_id: 7, is_primary: index === 0, sort_order: index })
    ),
  });

/** The file names of the new photos, in order. */
const pickedNames = () =>
  screen
    .queryAllByRole("button", { name: /^Изтрий .*\.\w+$/ })
    .map((button) => button.getAttribute("aria-label")!.replace("Изтрий ", ""));

const photoHeadings = () => screen.queryAllByRole("heading", { name: /^(Съществуващи|Нови) снимки$/ }).map((h) => h.textContent);
const pictures = () => screen.getAllByRole("img").map((image) => image.getAttribute("alt"));

/** The line that counts the photos, with its hint if it has one. */
const counter = () => screen.queryByText(/снимки общо\./)?.textContent?.replace(/\s+/g, " ").trim();

/** user-event can't drop files, so send the event a browser would. */
const drop = (...files: File[]) => fireEvent.drop(screen.getByText(DROP_HERE), { dataTransfer: { files } });

describe("PropertyForm, photos – picking", () => {
  it("explains what to do and the limits, and counts nothing yet", () => {
    openCreateForm();

    expect(screen.getByText(DROP_HERE)).toBeInTheDocument();
    expect(screen.getByText("Максимум 10 снимки общо, до 5MB всяка")).toBeInTheDocument();
    expect(counter()).toBeUndefined();
    expect(photoHeadings()).toEqual([]);
  });

  it("lets the admin choose several image files at once", () => {
    openCreateForm();

    expect(screen.getByLabelText("Снимки")).toHaveAttribute("multiple");
    expect(screen.getByLabelText("Снимки")).toHaveAttribute("accept", "image/jpeg,image/jpg,image/png,image/webp");
  });

  it("a click on the drop area opens the file chooser, but not while photos are being made smaller", async () => {
    const { user } = openCreateForm();
    let opened = 0;
    screen.getByLabelText("Снимки").addEventListener("click", () => opened++);
    await user.click(screen.getByText(DROP_HERE));
    expect(opened).toBe(1);
    await addPhotos(user, sized("golyama.jpg", 400 * KB));
    const before = opened;
    await user.click(screen.getByText(COMPRESSING));

    expect(opened).toBe(before);
    await screen.findByText(DROP_HERE);
  });

  it("lists the picked photos in order, marks the first as the main one and counts them", async () => {
    const { user } = openCreateForm();
    await pickPhotos(user, "hol.jpg", "kuhnya.jpg");
    await pickPhotos(user, "banya.jpg");

    expect(pickedNames()).toEqual(["hol.jpg", "kuhnya.jpg", "banya.jpg"]);
    for (const name of pickedNames()) expect(screen.getByText(name)).toBeInTheDocument();
    expect(pictures()).toEqual(["Preview 1", "Preview 2", "Preview 3"]);
    expect(screen.getAllByText("Главна")).toHaveLength(1);
    expect(counter()).toBe(`3 от 10 снимки общо. ${FIRST_IS_MAIN}`);
  });

  it("takes dropped photos", async () => {
    openCreateForm();
    const browserOpensFile = [fireEvent.dragOver(screen.getByText(DROP_HERE)), drop(jpg("hol.jpg"), jpg("kuhnya.jpg"))];

    await waitFor(() => expect(pickedNames()).toEqual(["hol.jpg", "kuhnya.jpg"]));
    expect(browserOpensFile).toEqual([false, false]);
  });

  it("removes a new photo", async () => {
    const { user } = openCreateForm();
    await pickPhotos(user, "hol.jpg", "kuhnya.jpg");
    await user.click(screen.getByRole("button", { name: "Изтрий hol.jpg" }));

    expect(pickedNames()).toEqual(["kuhnya.jpg"]);
    expect(counter()).toBe(`1 от 10 снимки общо. ${FIRST_IS_MAIN}`);
    await user.click(screen.getByRole("button", { name: "Изтрий kuhnya.jpg" }));
    expect(counter()).toBeUndefined();
  });

  it("the remove buttons show 'Изтрий' when pointed at", async () => {
    const { user } = openWithStoredPhotos(1);
    await pickPhotos(user, "hol.jpg");

    expect(screen.getAllByTitle("Изтрий")).toHaveLength(2);
  });
});

describe("PropertyForm, photos – limits", () => {
  it("refuses a file that is not a jpg, png or webp, with everything picked along with it", async () => {
    const { user } = openCreateForm();
    await addPhotos(user, jpg("hol.jpg"), gif);

    await expectAlert(WRONG_TYPE);
    expect(pickedNames()).toEqual([]);
  });

  it.each(["image/png", "image/webp", "image/jpg"])("accepts %s", async (type) => {
    const { user } = openCreateForm();
    await addPhotos(user, new File(["x"], "hol.img", { type }));

    await waitFor(() => expect(pickedNames()).toEqual(["hol.img"]));
  });

  it("refuses a file over 5 MB and accepts exactly 5 MB", async () => {
    const { user } = openCreateForm();
    await addPhotos(user, sized("golyama.jpg", 5 * MB + 1));
    await expectAlert(TOO_BIG);
    expect(pickedNames()).toEqual([]);
    await addPhotos(user, sized("golyama.jpg", 5 * MB));

    await waitFor(() => expect(pickedNames()).toEqual(["golyama.jpg"]));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("accepts 10 photos, and then no more", async () => {
    const { user } = openCreateForm();
    await pickPhotos(user, ...numbered(10));
    expect(counter()).toBe(`10 от 10 снимки общо. ${FIRST_IS_MAIN}`);
    await addPhotos(user, jpg("eshte.jpg"));

    await expectAlert("Максимум 10 снимки");
    expect(pickedNames()).toHaveLength(10);
  });

  it("says how many more photos fit when there are too many at once", async () => {
    const { user } = openWithStoredPhotos(8);
    await addPhotos(user, jpg("a.jpg"), jpg("b.jpg"), jpg("c.jpg"));

    await expectAlert("Можете да добавите само още 2 снимки");
    expect(pickedNames()).toEqual([]);
    await pickPhotos(user, "a.jpg", "b.jpg");
    expect(counter()).toBe("10 от 10 снимки общо.");
  });

  it("removing a new photo also removes the message", async () => {
    const { user } = openCreateForm();
    await pickPhotos(user, "hol.jpg");
    await addPhotos(user, gif);
    await expectAlert(WRONG_TYPE);
    await user.click(screen.getByRole("button", { name: "Изтрий hol.jpg" }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("makes photos over 300 KB smaller first, and keeps the original when that fails", async () => {
    const { user, backend, visited } = openCreateForm();
    await fillRequired(user, { photos: [] });
    await addPhotos(user, sized("golyama.jpg", 400 * KB));
    expect(screen.getByText(COMPRESSING)).toBeInTheDocument();
    expect(screen.queryByText(DROP_HERE)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Снимки")).toBeDisabled();
    await waitFor(() => expect(pickedNames()).toEqual(["golyama.jpg"]));
    expect(screen.getByText(DROP_HERE)).toBeInTheDocument();
    expect(screen.getByLabelText("Снимки")).toBeEnabled();
    await save(user);
    await waitForLeaving(visited);

    expect(backend.photosOf(1)).toHaveLength(1);
    expect(backend.photosOf(1)[0].url).toMatch(/\/1\/[^/]+\.jpg$/);
  });

  it("ignores photos dropped while others are being made smaller", async () => {
    const { user } = openCreateForm();
    await addPhotos(user, sized("golyama.jpg", 400 * KB));
    await act(async () => void fireEvent.drop(screen.getByText(COMPRESSING), { dataTransfer: { files: [jpg("hol.jpg")] } }));

    expect(pickedNames()).toEqual([]);
    await screen.findByText("golyama.jpg");
    expect(pickedNames()).toEqual(["golyama.jpg"]);
  });
});

describe("PropertyForm, photos – stored photos", () => {
  it("shows the stored photos apart from the new ones, with the main one marked", async () => {
    const { user } = openEditForm(property({ id: 7 }), {
      photos: [
        photo({ id: 1, property_id: 7, alt_text_bg: "Фасада" }),
        photo({ id: 2, property_id: 7, is_primary: true, sort_order: 1 }),
        photo({ id: 3, property_id: 7, sort_order: 2 }),
      ],
    });
    expect(photoHeadings()).toEqual(["Съществуващи снимки", "Нови снимки"]);
    expect(counter()).toBe("3 от 10 снимки общо.");
    await pickPhotos(user, "hol.jpg");

    expect(pictures()).toEqual(["Фасада", "Image 2", "Image 3", "Preview 1"]);
    expect(screen.getAllByText("Главна")).toHaveLength(1);
    expect(counter()).toBe("4 от 10 снимки общо.");
  });

  it("without stored photos left, the first new photo is marked as the main one", async () => {
    const { user } = openWithStoredPhotos(1);
    await pickPhotos(user, "hol.jpg");
    await user.click(screen.getByRole("button", { name: "Изтрий снимка 1" }));

    expect(photoHeadings()).toEqual([]);
    expect(screen.getAllByText("Главна")).toHaveLength(1);
    expect(counter()).toBe(`1 от 10 снимки общо. ${FIRST_IS_MAIN}`);
  });
});

describe("PropertyForm – features", () => {
  it("quirk: groups follow the first feature of each, and the building type group shows its internal key", () => {
    openCreateForm();

    expect(groupHeadings()).toEqual(["buildingType", "Екстериор", "Интериор", "Локация", "Сграда"]);
    expect(
      within(screen.getByRole("group", { name: "Екстериор" }))
        .getAllByRole("checkbox")
        .map((box) => box.closest("label")!.textContent)
    ).toEqual(["Тераса", "Гараж"]);
  });

  it("shows no groups when there are no features", () => {
    openCreateForm({ features: [] });

    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });
});
