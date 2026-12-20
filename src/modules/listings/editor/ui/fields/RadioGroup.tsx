import type { UseFormRegisterReturn } from "react-hook-form";
import { FieldError, type FieldProps } from "./Field";
import { RequiredMark } from "./FormSection";

interface RadioGroupProps extends Omit<FieldProps, "hint"> {
  field: UseFormRegisterReturn;
  options: readonly { value: string; label: string }[];
}

export function RadioGroup({ field, label, required, error, options }: RadioGroupProps) {
  const labelId = `${field.name}-label`;
  return (
    <div role="radiogroup" aria-labelledby={labelId}>
      <label id={labelId} className="block text-sm font-medium text-gray-700 mb-3">
        {label} {required && <RequiredMark />}
      </label>
      <div className="flex gap-6">
        {options.map((option) => (
          <label key={option.value} className="flex items-center">
            <input
              type="radio"
              value={option.value}
              {...field}
              className="w-4 h-4 text-[#D4AF37] border-gray-300 focus:ring-[#D4AF37]"
            />
            <span className="ml-2 text-sm text-gray-700">{option.label}</span>
          </label>
        ))}
      </div>
      <FieldError message={error} />
    </div>
  );
}
