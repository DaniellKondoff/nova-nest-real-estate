"use client";

import { useGalleryDraft } from "@/modules/listings/photos";
import type { PropertyWithDetails } from "@/types/property";
import { BasicInfoSection } from "./sections/BasicInfoSection";
import { DetailsSection } from "./sections/DetailsSection";
import { FeaturesSection, type FeatureChoice } from "./sections/FeaturesSection";
import { LocationSection, type Choice } from "./sections/LocationSection";
import { PhotosSection } from "./sections/PhotosSection";
import { SubmitBar } from "./sections/SubmitBar";
import { usePropertyForm } from "./usePropertyForm";
import { usePropertySubmit } from "./usePropertySubmit";

export interface PropertyFormProps {
  /** The stored listing; without it the form adds a new one. */
  initialData?: PropertyWithDetails;
  categories: readonly (Choice & { slug: string })[];
  neighborhoods: readonly Choice[];
  features: readonly FeatureChoice[];
  submitLabel?: string;
}

/** The admin form that adds or changes a listing: the property and its photos. */
export function PropertyForm({
  initialData,
  categories,
  neighborhoods,
  features,
  submitLabel = "Добави имот",
}: PropertyFormProps) {
  const photos = useGalleryDraft(initialData?.images);
  const { submit, isSubmitting, isSaved, submitError, photoError } = usePropertySubmit();
  const { form, isPlot, layout, showErrors } = usePropertyForm({
    stored: initialData && {
      property: initialData.property,
      featureIds: initialData.features?.map((feature) => feature.id) ?? [],
    },
    categories,
  });

  return (
    <form
      onSubmit={form.handleSubmit(async (draft) =>
        showErrors(await submit({ propertyId: initialData?.property.id, draft, gallery: photos.gallery }))
      )}
      className="space-y-8"
    >
      <BasicInfoSection form={form} />
      <LocationSection form={form} categories={categories} neighborhoods={neighborhoods} />
      <DetailsSection form={form} layout={layout} isPlot={isPlot} />
      <FeaturesSection form={form} features={features} />
      <PhotosSection photos={photos} error={photoError} />
      <SubmitBar label={submitLabel} isSubmitting={isSubmitting} isSaved={isSaved} error={submitError} />
    </form>
  );
}
