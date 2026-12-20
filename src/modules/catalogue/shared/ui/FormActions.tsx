import { Button } from "@/components/ui/button";

interface FormActionsProps {
  submitLabel: string;
  /** A save is under way, so a second one can't start. */
  isSaving: boolean;
  onCancel: () => void;
}

export function FormActions({ submitLabel, isSaving, onCancel }: FormActionsProps) {
  return (
    <div className="flex items-center gap-4 pt-6 border-t border-gray-200">
      <Button
        type="submit"
        disabled={isSaving}
        className="min-w-[160px] font-semibold bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition-colors"
      >
        {submitLabel}
      </Button>
      <Button
        type="button"
        onClick={onCancel}
        className="min-w-[100px] bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-md transition-colors"
      >
        Отказ
      </Button>
    </div>
  );
}
