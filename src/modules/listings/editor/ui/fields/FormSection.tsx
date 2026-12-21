import type { ReactNode } from "react";

/** A white card of the form with its heading. */
export function FormSection({ title, required, children }: { title: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="bg-white p-8 rounded-lg border border-gray-200">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">
        {title}
        {required && <> <RequiredMark /></>}
      </h2>
      {children}
    </div>
  );
}

export const RequiredMark = () => <span className="text-red-500">*</span>;
