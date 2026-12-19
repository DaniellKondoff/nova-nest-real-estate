import { z } from "zod";
import {
  FEATURE_CATEGORIES,
  FEATURE_MESSAGES,
  FEATURE_NAME_MAX_LENGTH,
  FEATURE_SORT_ORDER_MIN,
} from "@/modules/catalogue/features/domain";
import { requiredTextSchema } from "@/modules/catalogue/shared/adapters/next";

const nameBg = requiredTextSchema(FEATURE_NAME_MAX_LENGTH, {
  required: FEATURE_MESSAGES.nameRequired,
  tooLong: FEATURE_MESSAGES.nameTooLong,
});
const category = z.enum(FEATURE_CATEGORIES, { message: FEATURE_MESSAGES.categoryInvalid });
const sortOrder = z.number().int().min(FEATURE_SORT_ORDER_MIN);

export const featureCreateSchema = z.object({
  name_bg: nameBg,
  name_en: z.string().optional(),
  category,
  icon: z.string().optional(),
  is_active: z.boolean().default(true),
  sort_order: sortOrder.default(0),
});

export const featureUpdateSchema = z.object({
  name_bg: nameBg.optional(),
  name_en: z.string().optional(),
  category: category.optional(),
  icon: z.string().optional(),
  is_active: z.boolean().optional(),
  sort_order: sortOrder.optional(),
});
