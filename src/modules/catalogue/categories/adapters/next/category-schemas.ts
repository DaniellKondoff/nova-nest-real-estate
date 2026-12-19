import { z } from "zod";
import { CATEGORY_MESSAGES, CATEGORY_NAME_MAX_LENGTH } from "@/modules/catalogue/categories/domain";
import { requiredTextSchema, slugSchema } from "@/modules/catalogue/shared/adapters/next";

const nameBg = requiredTextSchema(CATEGORY_NAME_MAX_LENGTH, {
  required: CATEGORY_MESSAGES.nameRequired,
  tooLong: CATEGORY_MESSAGES.nameTooLong,
});

export const categoryCreateSchema = z.object({
  name_bg: nameBg,
  name_en: z.string().optional(),
  slug: slugSchema,
  icon: z.string().optional(),
  is_active: z.boolean().default(true),
});

export const categoryUpdateSchema = z.object({
  name_bg: nameBg.optional(),
  name_en: z.string().optional(),
  slug: slugSchema.optional(),
  icon: z.string().optional(),
  is_active: z.boolean().optional(),
});
