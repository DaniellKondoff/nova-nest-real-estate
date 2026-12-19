import { Eye, EyeOff } from "lucide-react";

interface ActivationToggleProps {
  isActive: boolean;
  onToggle: () => void;
}

export function ActivationToggle({ isActive, onToggle }: ActivationToggleProps) {
  const Icon = isActive ? Eye : EyeOff;
  return (
    <button
      onClick={onToggle}
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
        isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
      }`}
    >
      <Icon className="h-3 w-3" />
      {isActive ? "Активна" : "Неактивна"}
    </button>
  );
}
