export interface RequiredTextMessages {
  required: string;
  tooLong: string;
}

/**
 * The name rule shared by all catalogue terms. Returns the message to show, or undefined when the text is valid.
 * Text of only spaces counts as empty, but surrounding spaces count towards the maximum length.
 */
export function validateRequiredText(
  value: string,
  maxLength: number,
  messages: RequiredTextMessages
): string | undefined {
  if (!value.trim()) return messages.required;
  if (value.length > maxLength) return messages.tooLong;
  return undefined;
}
