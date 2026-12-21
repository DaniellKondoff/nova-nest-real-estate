import { Loader2 } from "lucide-react";

export const Loading = () => (
  <div role="status" className="flex items-center justify-center py-12">
    <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
    <span className="ml-3 text-gray-600">Зареждане...</span>
  </div>
);

export const LoadError = ({ message }: { message: string }) => (
  <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-6">
    <p className="text-red-800">{message}</p>
  </div>
);
