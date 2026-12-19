import { z } from "zod";
import {
  CatalogueError,
  SLUG_MESSAGES,
  SLUG_PATTERN,
  type RequiredTextMessages,
} from "@/modules/catalogue/shared/domain";

/** A required name in a request body. Unlike the form, the API accepts text of only spaces. */
export const requiredTextSchema = (maxLength: number, messages: RequiredTextMessages) =>
  z.string().min(1, messages.required).max(maxLength, messages.tooLong);

/** A slug in a request body. An empty one breaks both rules, so it gives two issues. */
export const slugSchema = z.string().min(1, SLUG_MESSAGES.required).regex(SLUG_PATTERN, SLUG_MESSAGES.invalid);

/** Turns a schema into the body check of a use case. The issues go to the caller as details. */
export const parseWith =
  <Data>(schema: z.ZodType<Data>) =>
  (body: unknown): Data => {
    const result = schema.safeParse(body);
    if (!result.success) {
      throw new CatalogueError("validation", "Невалидни данни", { details: result.error.issues });
    }
    return result.data;
  };
