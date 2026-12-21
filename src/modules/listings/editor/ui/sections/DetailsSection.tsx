import type { LayoutField } from "@/modules/listings/property";
import { FormSection, NumberInput } from "../fields";
import type { PropertyFormFields } from "../usePropertyForm";

interface DetailsSectionProps {
  form: PropertyFormFields;
  layout: readonly LayoutField[];
  isPlot: boolean;
}

/** The area, and the fields that describe a building. */
export function DetailsSection({ form, layout, isPlot }: DetailsSectionProps) {
  const { register } = form;
  const { errors } = form.formState;

  return (
    <FormSection title="Детайли за имота">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <NumberInput
          label="Площ (м²)"
          field={register("area_sqm", { valueAsNumber: true })}
          step="0.01"
          placeholder="85"
          error={errors.area_sqm?.message}
        />
        {layout.map(({ name, label, min, max, placeholder }) => (
          <NumberInput
            key={name}
            label={label}
            min={min}
            max={max}
            placeholder={placeholder}
            hint={isPlot ? "(незадължително за парцел)" : undefined}
            field={register(name, { valueAsNumber: true })}
            error={errors[name]?.message}
          />
        ))}
      </div>
    </FormSection>
  );
}
