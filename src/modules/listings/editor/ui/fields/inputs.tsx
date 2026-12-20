import type { ComponentProps, ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Field, type FieldProps } from "./Field";

/*
 * The inputs of the property form. React Hook Form keeps their values, so they take what its register() gives.
 * A field's id is its name.
 */

const ONE_LINE =
  "block w-full h-12 px-4 border border-gray-300 rounded-md focus:ring-[#D4AF37] focus:border-[#D4AF37] text-sm";
const MANY_LINES =
  "block w-full px-4 py-3 border border-gray-300 rounded-md focus:ring-[#D4AF37] focus:border-[#D4AF37] text-sm resize-y";

type Registered = FieldProps & { field: UseFormRegisterReturn };

export function TextInput({ field, placeholder, ...about }: Registered & { placeholder: string }) {
  return (
    <Field id={field.name} {...about}>
      <input id={field.name} type="text" {...field} className={ONE_LINE} placeholder={placeholder} />
    </Field>
  );
}

export function TextArea({ field, placeholder, ...about }: Registered & { placeholder: string }) {
  return (
    <Field id={field.name} {...about}>
      <textarea id={field.name} rows={5} {...field} className={MANY_LINES} placeholder={placeholder} />
    </Field>
  );
}

/** Register it with valueAsNumber. The browser itself refuses numbers outside min, max and step. */
export function NumberInput({
  field,
  placeholder,
  min,
  max,
  step,
  ...about
}: Registered & Pick<ComponentProps<"input">, "placeholder" | "min" | "max" | "step">) {
  return (
    <Field id={field.name} {...about}>
      <input
        id={field.name}
        type="number"
        step={step}
        {...field}
        min={min}
        max={max}
        className={ONE_LINE}
        placeholder={placeholder}
      />
    </Field>
  );
}

/** The placeholder can't be chosen again once something else is. */
export function SelectInput({ field, placeholder, children, ...about }: Registered & { placeholder: string; children: ReactNode }) {
  return (
    <Field id={field.name} {...about}>
      <select id={field.name} {...field} className={ONE_LINE} defaultValue="">
        <option value="" disabled>
          {placeholder}
        </option>
        {children}
      </select>
    </Field>
  );
}
