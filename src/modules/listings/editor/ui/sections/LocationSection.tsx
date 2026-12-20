import { FormSection, SelectInput } from "../fields";
import type { PropertyFormFields } from "../usePropertyForm";

/** A category or a neighborhood to choose. */
export interface Choice {
  id: number;
  name_bg: string;
}

interface LocationSectionProps {
  form: PropertyFormFields;
  categories: readonly Choice[];
  neighborhoods: readonly Choice[];
}

const optionsFor = (choices: readonly Choice[]) =>
  choices.map((choice) => (
    <option key={choice.id} value={choice.id}>
      {choice.name_bg}
    </option>
  ));

export function LocationSection({ form, categories, neighborhoods }: LocationSectionProps) {
  const { register } = form;
  const { errors } = form.formState;

  return (
    <FormSection title="Местоположение и категория">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SelectInput
          label="Тип имот"
          required
          field={register("category_id", { valueAsNumber: true })}
          placeholder="Изберете тип имот"
          error={errors.category_id?.message}
        >
          {optionsFor(categories)}
        </SelectInput>
        <SelectInput
          label="Квартал"
          required
          field={register("neighborhood_id", { valueAsNumber: true })}
          placeholder="Изберете квартал"
          error={errors.neighborhood_id?.message}
        >
          {optionsFor(neighborhoods)}
        </SelectInput>
      </div>
    </FormSection>
  );
}
