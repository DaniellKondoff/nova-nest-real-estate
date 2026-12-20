import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  EMPTY_PROPERTY_DRAFT,
  createPropertySchema,
  isPlotCategory,
  layoutFields,
  propertyToDraft,
  type Property,
  type PropertyDraft,
  type PropertyFieldErrors,
} from "@/modules/listings/property";

interface PropertyFormOptions {
  /** The stored property and the ids of its features; undefined for a new one. */
  stored?: { property: Property; featureIds: number[] };
  categories: readonly { id: number; name_bg: string }[];
  /** The last year of construction to accept. */
  currentYear?: number;
}

/** The fields of the property form: their values, rules and messages. */
export function usePropertyForm({ stored, categories, currentYear = new Date().getFullYear() }: PropertyFormOptions) {
  const [layout] = useState(() => layoutFields(currentYear));
  const [resolver] = useState(() => zodResolver(createPropertySchema(currentYear)));
  const form = useForm<PropertyDraft>({
    mode: "onChange",
    resolver,
    defaultValues: stored ? propertyToDraft(stored.property, stored.featureIds) : EMPTY_PROPERTY_DRAFT,
  });
  const { watch, trigger, clearErrors } = form;

  const categoryId = watch("category_id");
  const isPlot = isPlotCategory(categories.find((category) => category.id === categoryId));

  // The layout fields are optional for a plot, so another category can change which messages they need.
  useEffect(() => {
    if (!categoryId) return;
    const names = layout.map(({ name }) => name);
    if (isPlot) clearErrors(names);
    else void trigger(names);
  }, [categoryId, isPlot, layout, clearErrors, trigger]);

  /** Shows what the server found wrong, each message under its field. */
  const showErrors = (errors: PropertyFieldErrors) => {
    for (const [name, message] of Object.entries(errors)) form.setError(name as keyof PropertyDraft, { message });
  };

  return { form, isPlot, layout, showErrors };
}

export type PropertyFormFields = ReturnType<typeof usePropertyForm>["form"];
