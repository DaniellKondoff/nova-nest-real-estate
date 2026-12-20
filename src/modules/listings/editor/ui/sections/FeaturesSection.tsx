import { useController } from "react-hook-form";
import { FEATURE_CATEGORIES, FEATURE_CATEGORY_LABELS, type FeatureCategory } from "@/modules/catalogue/features";
import { groupFeatures } from "@/modules/listings/property";
import { FormSection } from "../fields";
import type { PropertyFormFields } from "../usePropertyForm";

/** A feature to choose, from the catalogue. */
export interface FeatureChoice {
  id: number;
  name_bg: string;
  category: FeatureCategory;
}

/** The same groups as on the Характеристики screen. */
const GROUPS = FEATURE_CATEGORIES.map((key) => ({ key, label: FEATURE_CATEGORY_LABELS[key] }));

export function FeaturesSection({ form, features }: { form: PropertyFormFields; features: readonly FeatureChoice[] }) {
  const { field } = useController({ name: "features", control: form.control });
  const chosen = field.value ?? [];
  const toggle = (id: number) =>
    field.onChange(chosen.includes(id) ? chosen.filter((chosenId) => chosenId !== id) : [...chosen, id]);

  return (
    <FormSection title="Характеристики">
      <div className="space-y-6">
        {groupFeatures(features, GROUPS).map((group) => (
          <div key={group.key} role="group" aria-labelledby={`features-${group.key}`}>
            <h3 id={`features-${group.key}`} className="text-sm font-medium text-gray-700 mb-3">
              {group.label}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {group.features.map((feature) => (
                <FeatureCheckbox
                  key={feature.id}
                  label={feature.name_bg}
                  isChecked={chosen.includes(feature.id)}
                  onToggle={() => toggle(feature.id)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </FormSection>
  );
}

function FeatureCheckbox({ label, isChecked, onToggle }: { label: string; isChecked: boolean; onToggle: () => void }) {
  return (
    <label
      className={`
                              flex items-center p-3 border rounded-md cursor-pointer transition-all
                              ${
                                isChecked
                                  ? "border-[#D4AF37] bg-[#D4AF37]/10"
                                  : "border-gray-200 hover:border-[#D4AF37]"
                              }
                            `}
    >
      <input
        type="checkbox"
        checked={isChecked}
        onChange={onToggle}
        className="w-4 h-4 text-[#D4AF37] border-gray-300 rounded focus:ring-[#D4AF37]"
      />
      <span className="ml-2 text-sm text-gray-700">{label}</span>
    </label>
  );
}
