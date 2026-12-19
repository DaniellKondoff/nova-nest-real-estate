import type { ReactNode } from "react";

/** The main name of a term. */
export function NameCell({ children }: { children: ReactNode }) {
  return <div className="text-sm font-medium text-gray-900">{children}</div>;
}

export function TextCell({ children }: { children: ReactNode }) {
  return <div className="text-sm text-gray-900">{children}</div>;
}

/** The name of a Lucide icon, or a dash when the term has none. */
export function IconNameCell({ icon }: { icon?: string | null }) {
  if (!icon) return <span className="text-gray-400">—</span>;
  return (
    <div className="flex items-center">
      <span className="text-sm text-gray-600">{icon}</span>
    </div>
  );
}
