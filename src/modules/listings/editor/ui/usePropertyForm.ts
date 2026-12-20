import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  EMPTY_PROPERTY_DRAFT,
  LAYOUT_FIELDS,
  isPlotCategory,
  propertyFormSchema,
  propertyToDraft,
  type Property,
  type PropertyDraft,
} from "@/modules/listings/property";

interface PropertyFormOptions {
  /** The stored property and the ids of its features; undefined for a new one. */
  stored?: { property: Property; featureIds: number[] };
  categories: readonly { id: number; name_bg: string }[];
}

const LAYOUT_NAMES = LAYOUT_FIELDS.map(({ name }) => name);

/** The fields of the property form: their values, rules and messages. */
export function usePropertyForm({ stored, categories }: PropertyFormOptions) {
  const form = useForm<PropertyDraft>({
    mode: "onChange",
    resolver: zodResolver(propertyFormSchema),
    defaultValues: stored ? propertyToDraft(stored.property, stored.featureIds) : EMPTY_PROPERTY_DRAFT,
  });
  const { watch, trigger, clearErrors } = form;

  const categoryId = watch("category_id");
  const isPlot = isPlotCategory(categories.find((category) => category.id === categoryId));

  // The layout fields are optional for a plot, so another category can change which messages they need.
  useEffect(() => {
    if (!categoryId) return;
    if (isPlot) clearErrors(LAYOUT_NAMES);
    else void trigger(LAYOUT_NAMES);
  }, [categoryId, isPlot, clearErrors, trigger]);

  return { form, isPlot };
}

export type PropertyFormFields = ReturnType<typeof usePropertyForm>["form"];
