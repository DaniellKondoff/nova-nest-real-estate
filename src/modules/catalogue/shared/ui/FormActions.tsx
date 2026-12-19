import { Button } from "@/components/ui/button";

export function FormActions({ submitLabel, onCancel }: { submitLabel: string; onCancel: () => void }) {
  return (
    <div className="flex items-center gap-4 pt-6 border-t border-gray-200">
      <Button
        type="submit"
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
