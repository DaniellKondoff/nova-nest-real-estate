import { Input } from "@/components/ui/input";
import { FieldLabel } from "./FieldLabel";

interface TextFieldProps {
  id: string;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  /** Something to know before saving. An error is shown instead of it. */
  warning?: string;
  /** "number" adds the browser's own number check, with an optional minimum. Step "any" allows decimals. */
  type?: "text" | "number";
  min?: number;
  step?: "any";
}

export function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  error,
  warning,
  type,
  min,
  step,
}: TextFieldProps) {
  return (
    <div>
      <FieldLabel id={id} label={label} />
      <Input
        id={id}
        type={type}
        min={min}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={error ? "border-red-500" : ""}
      />
      {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
      {!error && warning && <p className="text-amber-700 text-sm mt-1">{warning}</p>}
    </div>
  );
}
