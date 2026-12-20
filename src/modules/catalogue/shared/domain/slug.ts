/** A slug is the part of a public URL that names a term: small Latin letters, digits and hyphens. */
export const SLUG_PATTERN = /^[a-z0-9-]+$/;

export const SLUG_MESSAGES = {
  required: "Slug е задължителен",
  invalid: "Slug може да съдържа само малки букви, цифри и тирета",
  addressChanges: "Нов slug сменя публичния адрес на страницата и старите връзки към нея спират да работят.",
} as const;

/** Returns the message to show, or undefined when the slug is valid. A slug of only spaces counts as empty. */
export function validateSlug(value: string): string | undefined {
  if (!value.trim()) return SLUG_MESSAGES.required;
  if (!SLUG_PATTERN.test(value)) return SLUG_MESSAGES.invalid;
  return undefined;
}

/** The official Bulgarian transliteration (Закон за транслитерацията). */
const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
  ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht", ъ: "a", ь: "y", ю: "yu", я: "ya",
};

/** Makes a slug from a name. Bulgarian letters become Latin ones; "ия" at the end of a word becomes "ia". */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/ия(?![а-я])/g, "ia")
    .replace(/[а-я]/g, (letter) => LATIN[letter] ?? "")
    .replace(/[^a-z0-9\s-]/g, "") // Remove special characters, keep letters, numbers, spaces, hyphens
    .replace(/[\s-]+/g, "-") // One hyphen between words
    .replace(/^-|-$/g, ""); // No hyphen at the start or end
}

/**
 * The slug of a new term after its name changed: it follows the name until the admin types a slug of their own.
 * An emptied slug follows the name again.
 */
export function followName(slug: string, previousName: string, name: string): string {
  const isSuggested = !slug || slug === generateSlug(previousName);
  return isSuggested ? generateSlug(name) : slug;
}

/** The warning for a stored term whose slug was edited; undefined when the public address stays the same. */
export function slugWarning(slug: string, storedSlug: string | undefined): string | undefined {
  return storedSlug !== undefined && slug !== storedSlug ? SLUG_MESSAGES.addressChanges : undefined;
}
