import type { ReactNode } from "react";
import { Typography } from "@/components/ui/typography";
import { FormActions } from "./FormActions";

interface TermFormProps {
  title: string;
  submitLabel: string;
  isSaving: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  /** The fields. */
  children: ReactNode;
}

/** The card with the create or edit form, above the table. */
export function TermForm({ title, submitLabel, isSaving, onSubmit, onCancel, children }: TermFormProps) {
  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
      <Typography variant="h3" className="text-lg font-medium text-gray-900 mb-6">
        {title}
      </Typography>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="space-y-4"
      >
        {children}
        <FormActions submitLabel={submitLabel} isSaving={isSaving} onCancel={onCancel} />
      </form>
    </div>
  );
}
