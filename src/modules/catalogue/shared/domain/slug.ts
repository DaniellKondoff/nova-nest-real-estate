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
