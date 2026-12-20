"use client";


import type { PropertyCategory, PropertyWithDetails } from "@/types/property";
import type { StaraZagoraNeighborhood } from "@/types/search";
import type { Tables } from "@/types/database.generated";
import {
  BasicInfoSection,
  DetailsSection,
  FeaturesSection,
  LocationSection,
  PhotosSection,
  SubmitBar,
  usePropertyForm,
  usePropertySubmit,
} from "@/modules/listings/editor";
import { useGalleryDraft } from "@/modules/listings/photos";


type PropertyFeature = Tables<"property_features">;

interface PropertyFormProps {
  initialData?: PropertyWithDetails;
  categories: PropertyCategory[];
  neighborhoods: StaraZagoraNeighborhood[];
  features: PropertyFeature[];
  submitLabel?: string;
}

export default function PropertyForm({
  initialData,
  categories,
  neighborhoods,
  features,
  submitLabel = "Добави имот",
}: PropertyFormProps) {
  const photos = useGalleryDraft(initialData?.images);
  const { submit, isSubmitting, submitError, photoError } = usePropertySubmit();
  const { form, isPlot } = usePropertyForm({
    stored: initialData && {
      property: initialData.property,
      featureIds: initialData.features?.map((feature) => feature.id) ?? [],
    },
    categories,
  });

  return (
    <form
      onSubmit={form.handleSubmit((draft) =>
        submit({ propertyId: initialData?.property.id, draft, gallery: photos.gallery })
      )}
      className="space-y-8"
    >
      <BasicInfoSection form={form} />
      <LocationSection form={form} categories={categories} neighborhoods={neighborhoods} />
      <DetailsSection form={form} isPlot={isPlot} />

      <FeaturesSection form={form} features={features} />
      <PhotosSection photos={photos} error={photoError} />
      <SubmitBar label={submitLabel} isSubmitting={isSubmitting} error={submitError} />
    </form>
  );
}

