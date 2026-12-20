/** A slug is the part of a public URL that names a term: small Latin letters, digits and hyphens. */
export const SLUG_PATTERN = /^[a-z0-9-]+$/;

export const SLUG_MESSAGES = {
  required: "Slug е задължителен",
  invalid: "Slug може да съдържа само малки букви, цифри и тирета",
} as const;

/** Returns the message to show, or undefined when the slug is valid. A slug of only spaces counts as empty. */
export function validateSlug(value: string): string | undefined {
  if (!value.trim()) return SLUG_MESSAGES.required;
  if (!SLUG_PATTERN.test(value)) return SLUG_MESSAGES.invalid;
  return undefined;
}

/** Makes a slug from Latin text. Other letters, Cyrillic included, are dropped, so the result can be empty. */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "") // Remove special characters, keep letters, numbers, spaces, hyphens
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ""); // Trim hyphens from start and end
}
