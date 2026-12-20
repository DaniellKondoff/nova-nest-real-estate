import { FieldLabel } from "./FieldLabel";

interface TextAreaFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows: number;
}

export function TextAreaField({ id, label, value, onChange, placeholder, rows }: TextAreaFieldProps) {
  return (
    <div>
      <FieldLabel id={id} label={label} />
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        rows={rows}
      />
    </div>
  );
}
