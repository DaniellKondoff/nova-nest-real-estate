import { Loader2 } from "lucide-react";

interface SubmitBarProps {
  label: string;
  isSubmitting: boolean;
  /** The page is about to change. The button can't be used again, or it would add the listing twice. */
  isSaved: boolean;
  /** Why the last save failed. */
  error: string | null;
}

export function SubmitBar({ label, isSubmitting, isSaved, error }: SubmitBarProps) {
  return (
    <>
      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}
      <div className="bg-white p-8 rounded-lg border border-gray-200">
        <button
          type="submit"
          disabled={isSubmitting || isSaved}
          className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-8 py-3 bg-accent text-white font-medium rounded-md hover:bg-accent-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Запазване...</span>
            </>
          ) : (
            <span>{label}</span>
          )}
        </button>
      </div>
    </>
  );
}
