/*
 * The form and the API check a property differently today, so there are two rule sets. Keep them apart until
 * they are made one on purpose.
 */

export const PROPERTY_FORM_RULES = {
  title: { min: 3, max: 200, required: "Въведете заглавие.", tooLong: "Максимум 200 символа" },
  description: { min: 20, max: 5000, required: "Минимум 20 символа", tooLong: "Максимум 5000 символа" },
  address: { min: 3, required: "Въведете адрес" },
  priceEur: { min: 1, tooLow: "Цената трябва да е поне 1 EUR" },
  category: { required: "Изберете тип имот" },
  neighborhood: { required: "Изберете квартал" },
} as const;

export const PROPERTY_API_RULES = {
  title: { min: 3, required: "Въведете заглавие." },
  description: { min: 10, required: "Въведете описание." },
  address: { min: 3, required: "Въведете адрес." },
  yearBuilt: { min: 1800 },
} as const;
