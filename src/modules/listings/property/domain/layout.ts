import type { PropertyDraft } from "./property-draft";

/** The last year of construction the form accepts. */
export const CURRENT_YEAR = 2025;

export type LayoutFieldName = keyof Pick<
  PropertyDraft,
  "rooms" | "bedrooms" | "bathrooms" | "floor" | "total_floors" | "year_built"
>;

export interface LayoutField {
  name: LayoutFieldName;
  label: string;
  /** The browser refuses numbers outside min and max, also for a plot. */
  min: number;
  max: number;
  placeholder: string;
}

/** The whole-number fields that describe a building, in the order of the form. They are optional for a plot. */
export const LAYOUT_FIELDS: readonly LayoutField[] = [
  { name: "rooms", label: "Брой стаи", min: 1, max: 20, placeholder: "3" },
  { name: "bedrooms", label: "Спални", min: 0, max: 10, placeholder: "2" },
  { name: "bathrooms", label: "Бани", min: 0, max: 10, placeholder: "1" },
  { name: "floor", label: "Етаж", min: -5, max: 100, placeholder: "3" },
  { name: "total_floors", label: "Общо етажи", min: 1, max: 100, placeholder: "6" },
  { name: "year_built", label: "Година на строителство", min: 1800, max: CURRENT_YEAR, placeholder: "2010" },
];
