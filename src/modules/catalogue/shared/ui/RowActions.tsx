import { Edit2, Trash2 } from "lucide-react";

interface RowActionsProps {
  /** The term's Bulgarian name, for the accessible names of the buttons. */
  name: string;
  /** Shows "Редактирай" and "Изтрий" when the mouse is over the buttons. */
  withTooltips?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export function RowActions({ name, withTooltips, onEdit, onDelete }: RowActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onEdit}
        title={withTooltips ? "Редактирай" : undefined}
        aria-label={`Редактирай ${name}`}
        className="text-blue-600 hover:text-blue-900"
      >
        <Edit2 className="h-4 w-4" />
      </button>
      <button
        onClick={onDelete}
        title={withTooltips ? "Изтрий" : undefined}
        aria-label={`Изтрий ${name}`}
        className="text-red-600 hover:text-red-900"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
