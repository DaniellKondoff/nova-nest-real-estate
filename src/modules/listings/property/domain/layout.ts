import type { PropertyDraft } from "./property-draft";

export type LayoutFieldName = keyof Pick<
  PropertyDraft,
  "rooms" | "bedrooms" | "bathrooms" | "floor" | "total_floors" | "year_built"
>;

export interface LayoutField {
  name: LayoutFieldName;
  label: string;
  min: number;
  max: number;
  placeholder: string;
  outOfRange: string;
}

/**
 * The whole-number fields that describe a building, in the order of the form. All are optional, but a number that
 * is given must make sense, also for a plot. The caller brings the year, so the rules don't depend on a clock.
 */
export const layoutFields = (currentYear: number): LayoutField[] =>
  (
    [
      ["rooms", "Брой стаи", "Брой стаи", 1, 20, "3"],
      ["bedrooms", "Спални", "Брой спални", 0, 10, "2"],
      ["bathrooms", "Бани", "Брой бани", 0, 10, "1"],
      ["floor", "Етаж", "Етажът", -5, 100, "3"],
      ["total_floors", "Общо етажи", "Общо етажи", 1, 100, "6"],
      ["year_built", "Година на строителство", "Година на строителство", 1800, currentYear, "2010"],
    ] as const
  ).map(([name, label, subject, min, max, placeholder]) => ({
    name,
    label,
    min,
    max,
    placeholder,
    outOfRange: `${subject} трябва да е между ${min} и ${max}`,
  }));

export const NOT_A_WHOLE_NUMBER = "Въведете цяло число";

/** Why this number can't be stored in the field, or null when it can. */
export function checkLayoutValue({ min, max, outOfRange }: LayoutField, value: number): string | null {
  if (!Number.isInteger(value)) return NOT_A_WHOLE_NUMBER;
  return value < min || value > max ? outOfRange : null;
}
