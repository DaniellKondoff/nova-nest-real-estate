import { FieldLabel } from "./FieldLabel";

interface SelectFieldProps<Value extends string> {
  id: string;
  label: string;
  value: Value;
  options: { value: Value; label: string }[];
  onChange: (value: Value) => void;
}

export function SelectField<Value extends string>({ id, label, value, options, onChange }: SelectFieldProps<Value>) {
  return (
    <div>
      <FieldLabel id={id} label={label} />
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as Value)}
        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
