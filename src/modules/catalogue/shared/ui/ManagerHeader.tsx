import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";

interface ManagerHeaderProps {
  title: string;
  description: string;
  addLabel: string;
  onAdd: () => void;
}

export function ManagerHeader({ title, description, addLabel, onAdd }: ManagerHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <Typography variant="h2" className="text-xl font-semibold text-gray-900">
          {title}
        </Typography>
        <Typography variant="p" className="text-gray-600 mt-1">
          {description}
        </Typography>
      </div>
      <Button
        onClick={onAdd}
        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
      >
        <Plus className="h-4 w-4" />
        {addLabel}
      </Button>
    </div>
  );
}
