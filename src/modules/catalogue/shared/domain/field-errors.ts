/** The result of validating a draft: one Bulgarian message per invalid field. */
export type FieldErrors<Draft> = Partial<Record<keyof Draft, string>>;

/** A field set to undefined counts as valid: that is how the form clears an error. */
export function hasErrors<Draft>(errors: FieldErrors<Draft>): boolean {
  return Object.values(errors).some((message) => message !== undefined);
}
