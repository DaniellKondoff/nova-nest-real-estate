import { FormSection, NumberInput, RadioGroup, TextArea, TextInput } from "../fields";
import type { PropertyFormFields } from "../usePropertyForm";

const OPERATIONS = [
  { value: "sale", label: "Продажба" },
  { value: "rent", label: "Наем" },
];

export function BasicInfoSection({ form }: { form: PropertyFormFields }) {
  const { register } = form;
  const { errors } = form.formState;

  return (
    <FormSection title="Основна информация">
      <div className="space-y-6">
        <TextInput
          label="Заглавие (BG)"
          required
          field={register("title_bg")}
          placeholder="Например: Тристаен апартамент в центъра"
          error={errors.title_bg?.message}
        />
        <TextInput
          label="Заглавие (EN)"
          field={register("title_en")}
          placeholder="Example: Three-room apartment in the center"
          error={errors.title_en?.message}
        />
        <TextArea
          label="Описание (BG)"
          required
          field={register("description_bg")}
          placeholder="Въведете подробно описание на имота..."
          error={errors.description_bg?.message}
        />
        <TextArea
          label="Описание (EN)"
          field={register("description_en")}
          placeholder="Enter detailed property description..."
          error={errors.description_en?.message}
        />
        <TextInput
          label="Адрес (BG)"
          required
          field={register("address_bg")}
          placeholder="Например: ул. Цар Симеон Велики 15"
          error={errors.address_bg?.message}
        />
        <NumberInput
          label="Цена (EUR)"
          required
          field={register("price_eur", { valueAsNumber: true })}
          step="0.01"
          min="1"
          placeholder="50000"
          error={errors.price_eur?.message}
        />
        <RadioGroup
          label="Тип операция"
          required
          field={register("operation_type")}
          options={OPERATIONS}
          error={errors.operation_type?.message}
        />
      </div>
    </FormSection>
  );
}
