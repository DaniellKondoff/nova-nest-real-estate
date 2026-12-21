import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent, { PointerEventsCheckLevel } from "@testing-library/user-event";
import { expect } from "vitest";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import PropertyForm from "@/components/admin/PropertyForm";
import {
  CATEGORIES,
  FEATURES,
  NEIGHBORHOODS,
  installPropertiesBackend,
  type StoredPhoto,
  type StoredProperty,
} from "./fakes/properties-backend";
import { renderWithRouter } from "./next-router";

/** What the three characterisation suites of the property form share: opening it, filling it in and reading it. */

/*
 * The form has some 150 elements. Working out for each whether CSS hides it or lets clicks through takes most of
 * a test's time, and without the stylesheet it proves nothing, so skip it.
 */
configure({
  defaultHidden: true,
  // By default a failed query prints the whole form, which is slow to make and hard to read.
  getElementError: (message) => new Error(message ?? "Not found"),
});

/** Without `delay: null` every step waits about 15 ms. The form must refuse wrong file types itself, so don't filter them. */
const setupUser = () =>
  userEvent.setup({ delay: null, applyAccept: false, pointerEventsCheck: PointerEventsCheckLevel.Never });
export type User = ReturnType<typeof setupUser>;

type FormProps = Partial<Parameters<typeof PropertyForm>[0]>;

const renderForm = (props: FormProps) =>
  renderWithRouter(
    <PropertyForm categories={CATEGORIES} neighborhoods={NEIGHBORHOODS} features={FEATURES} {...props} />,
    { wrapper: AdminToastProvider }
  );

export function openCreateForm(props: FormProps = {}) {
  const backend = installPropertiesBackend();
  const { visited } = renderForm(props);
  return { backend, visited, user: setupUser() };
}

/** Opens the form for a stored property, as the edit page does. */
export function openEditForm(
  property: StoredProperty,
  { photos = [], featureIds, ...props }: { photos?: StoredPhoto[]; featureIds?: number[] } & FormProps = {}
) {
  const backend = installPropertiesBackend({
    properties: [property],
    photos,
    features: { [property.id]: featureIds ?? [] },
  });
  const { visited } = renderForm({
    initialData: {
      property,
      neighborhood: null,
      category: null,
      images: photos,
      features: featureIds && FEATURES.filter((feature) => featureIds.includes(feature.id)),
    },
    submitLabel: "Запази промените",
    ...props,
  });
  return { backend, visited, user: setupUser() };
}

export const TITLE = "Заглавие (BG) *";
export const TITLE_EN = "Заглавие (EN)";
export const DESCRIPTION = "Описание (BG) *";
export const DESCRIPTION_EN = "Описание (EN)";
export const ADDRESS = "Адрес (BG) *";
export const PRICE = "Цена (EUR) *";
export const CATEGORY = "Тип имот *";
export const NEIGHBORHOOD = "Квартал *";
export const AREA = "Площ (м²)";
export const LAYOUT_LABELS = ["Брой стаи", "Спални", "Бани", "Етаж", "Общо етажи", "Година на строителство"];

export const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

/** Replaces a field's text. It pastes, because typing long text key by key is slow. */
export async function fill(user: User, label: string, value: string) {
  await user.clear(field(label));
  if (value) await user.paste(value);
}

export const choose = (user: User, label: string, option: string) =>
  user.selectOptions(screen.getByLabelText(label), option);

export const jpg = (name: string) => new File(["x"], name, { type: "image/jpeg" });

export async function addPhotos(user: User, ...files: File[]) {
  await user.upload(screen.getByLabelText("Снимки"), files);
}

/** Adds photos and waits until each one is listed. */
export async function pickPhotos(user: User, ...names: string[]) {
  await addPhotos(user, ...names.map(jpg));
  for (const name of names) await screen.findByRole("button", { name: `Изтрий ${name}` });
}

export const VALID = {
  title: "Тристаен апартамент в Лозенец",
  description: "Просторен апартамент с изглед към парка.",
  address: "ул. Цар Симеон Велики 15",
};

/**
 * Sets fields in one go, for the setup of a test: one event per field instead of the five or six of a real edit.
 * Tests about a field itself use fill() and choose().
 */
export function enter(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) fireEvent.change(field(label), { target: { value } });
}

const optionValue = (label: string, option: string) =>
  within(field(label)).getByRole<HTMLOptionElement>("option", { name: option }).value;

/** Fills in everything a listing needs to be saved, with one photo. */
export async function fillRequired(user: User, { category = "Апартамент", photos = ["hol.jpg"] } = {}) {
  enter({
    [TITLE]: VALID.title,
    [DESCRIPTION]: VALID.description,
    [ADDRESS]: VALID.address,
    [PRICE]: "95000",
    [CATEGORY]: optionValue(CATEGORY, category),
    [NEIGHBORHOOD]: optionValue(NEIGHBORHOOD, "Лозенец"),
  });
  if (photos.length) await pickPhotos(user, ...photos);
}

export const save = (user: User, label = "Добави имот") => user.click(screen.getByRole("button", { name: label }));
export const saveChanges = (user: User) => save(user, "Запази промените");

export const waitForLeaving = (visited: string[]) => waitFor(() => expect(visited).toEqual(["/admin/properties/"]));

export const expectAlert = async (message: string) =>
  expect((await screen.findByRole("alert")).textContent).toBe(message);

/** Waits for a message that belongs to a field, then for it to go once the field is right. */
export const expectMessage = async (message: string) => expect(await screen.findByText(message)).toBeInTheDocument();
export const expectNoMessage = (message: string) =>
  waitFor(() => expect(screen.queryByText(message)).not.toBeInTheDocument());

export const groupHeadings = () =>
  screen.getAllByRole("group").map((group) => within(group).getByRole("heading").textContent);
