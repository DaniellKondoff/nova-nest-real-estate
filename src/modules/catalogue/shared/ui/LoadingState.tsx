import { Typography } from "@/components/ui/typography";

export function LoadingState() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <Typography variant="p" className="text-gray-500 mt-2">Зареждане...</Typography>
      </div>
    </div>
  );
}
