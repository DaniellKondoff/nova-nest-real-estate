"use client";

import { Controller } from "react-hook-form";
import { Loader2 } from "lucide-react";
import type { PropertyCategory, PropertyWithDetails } from "@/types/property";
import type { StaraZagoraNeighborhood } from "@/types/search";
import type { Tables } from "@/types/database.generated";
import {
  BasicInfoSection,
  DetailsSection,
  LocationSection,
  usePropertyForm,
  usePropertySubmit,
} from "@/modules/listings/editor";
import { useGalleryDraft } from "@/modules/listings/photos";
import { groupFeatures } from "@/modules/listings/property";
import ImageUpload from "./ImageUpload";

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
  const { submit, isSubmitting, submitError, photoError: imageError } = usePropertySubmit();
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

      {/* Features Section */}
      <div className="bg-white p-8 rounded-lg border border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">
          Характеристики
        </h2>

        <Controller
          name="features"
          control={form.control}
          render={({ field }) => {
            const handleFeatureToggle = (featureId: number) => {
              const currentFeatures = field.value || [];
              if (currentFeatures.includes(featureId)) {
                field.onChange(currentFeatures.filter((id) => id !== featureId));
              } else {
                field.onChange([...currentFeatures, featureId]);
              }
            };


            return (
              <div className="space-y-6">
                {groupFeatures(features).map(({ key: category, label, features: categoryFeatures }) => (
                  <div key={category} role="group" aria-labelledby={`features-${category}`}>
                    <h3 id={`features-${category}`} className="text-sm font-medium text-gray-700 mb-3">
                      {label}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {categoryFeatures.map((feature) => {
                        const isSelected = field.value?.includes(feature.id) || false;
                        return (
                          <label
                            key={feature.id}
                            className={`
                              flex items-center p-3 border rounded-md cursor-pointer transition-all
                              ${
                                isSelected
                                  ? "border-[#D4AF37] bg-[#D4AF37]/10"
                                  : "border-gray-200 hover:border-[#D4AF37]"
                              }
                            `}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleFeatureToggle(feature.id)}
                              className="w-4 h-4 text-[#D4AF37] border-gray-300 rounded focus:ring-[#D4AF37]"
                            />
                            <span className="ml-2 text-sm text-gray-700">
                              {feature.name_bg}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          }}
        />
      </div>

      {/* Images Section */}
      <div className="bg-white p-8 rounded-lg border border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">
          Снимки <span className="text-red-500">*</span>
        </h2>

        <ImageUpload photos={photos} />

        {imageError && (
          <p role="alert" className="mt-4 text-sm text-red-600">{imageError}</p>
        )}
      </div>

      {/* Error Display */}
      {submitError && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-800">{submitError}</p>
        </div>
      )}

      {/* Submit Button */}
      <div className="bg-white p-8 rounded-lg border border-gray-200">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-8 py-3 bg-[#D4AF37] text-white font-medium rounded-md hover:bg-[#B8941F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Запазване...</span>
            </>
          ) : (
            <span>{submitLabel}</span>
          )}
        </button>
      </div>
    </form>
  );
}

