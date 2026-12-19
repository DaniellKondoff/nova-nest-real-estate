import { Input } from "@/components/ui/input";
import { FieldLabel } from "./FieldLabel";

interface TextFieldProps {
  id: string;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  /** "number" adds the browser's own number check, with an optional minimum. */
  type?: "text" | "number";
  min?: number;
}

export function TextField({ id, label, value, onChange, placeholder, error, type, min }: TextFieldProps) {
  return (
    <div>
      <FieldLabel id={id} label={label} />
      <Input
        id={id}
        type={type}
        min={min}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={error ? "border-red-500" : ""}
      />
      {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
    </div>
  );
}
