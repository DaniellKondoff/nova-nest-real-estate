import { LAYOUT_FIELDS } from "@/modules/listings/property";
import { FormSection, NumberInput } from "../fields";
import type { PropertyFormFields } from "../usePropertyForm";

/** The area, and the fields that describe a building. */
export function DetailsSection({ form, isPlot }: { form: PropertyFormFields; isPlot: boolean }) {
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
        {LAYOUT_FIELDS.map(({ name, ...about }) => (
          <NumberInput
            key={name}
            {...about}
            hint={isPlot ? "(незадължително за парцел)" : undefined}
            field={register(name, { valueAsNumber: true })}
            error={errors[name]?.message}
          />
        ))}
      </div>
    </FormSection>
  );
}
