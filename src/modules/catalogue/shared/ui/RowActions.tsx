import { Edit2, Trash2 } from "lucide-react";

interface RowActionsProps {
  /** The term's Bulgarian name, for the accessible names of the buttons. */
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}

export function RowActions({ name, onEdit, onDelete }: RowActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <button onClick={onEdit} aria-label={`Редактирай ${name}`} className="text-blue-600 hover:text-blue-900">
        <Edit2 className="h-4 w-4" />
      </button>
      <button onClick={onDelete} aria-label={`Изтрий ${name}`} className="text-red-600 hover:text-red-900">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
