import type { ReactNode } from "react";
import { RequiredMark } from "./FormSection";

export interface FieldProps {
  label: string;
  required?: boolean;
  /** A short remark after the label. */
  hint?: string;
  error?: string;
}

export const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="mt-1 text-sm text-red-600">{message}</p> : null;

/** A label above its input, and the message under it. */
export function Field({ id, label, required, hint, error, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">
        {label} {required && <RequiredMark />}
        {hint && <span className="text-gray-500 text-xs">{hint}</span>}
      </label>
      {children}
      <FieldError message={error} />
    </div>
  );
}
