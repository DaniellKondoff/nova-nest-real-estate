import type { PropertyDraft } from "./property-draft";

/** The rules of a property, for the form and the API alike. Those of the layout fields are in layout.ts. */
export const PROPERTY_RULES = {
  title: { min: 3, max: 200, required: "Въведете заглавие.", tooLong: "Максимум 200 символа" },
  description: { min: 20, max: 5000, required: "Минимум 20 символа", tooLong: "Максимум 5000 символа" },
  address: { min: 3, required: "Въведете адрес" },
  priceEur: { min: 1, required: "Въведете цена", tooLow: "Цената трябва да е поне 1 EUR" },
  category: { required: "Изберете тип имот" },
  neighborhood: { required: "Изберете квартал" },
  area: { min: 0, tooLow: "Площта не може да е отрицателна" },
} as const;

/** What is wrong with a property, by field. */
export type PropertyFieldErrors = Partial<Record<keyof PropertyDraft, string>>;
