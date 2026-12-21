import { Loader2 } from "lucide-react";

export const Loading = () => (
  <div role="status" className="flex items-center justify-center py-12">
    <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
    <span className="ml-3 text-gray-600">Зареждане...</span>
  </div>
);

export const LoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-center justify-between gap-4">
    <p className="text-red-800">{message}</p>
    <button
      onClick={onRetry}
      className="inline-flex items-center px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded-md hover:bg-red-700 transition-colors"
    >
      Опитай отново
    </button>
  </div>
);
