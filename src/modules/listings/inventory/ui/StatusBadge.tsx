import { STATUS_BADGES, type ListingSummary, type StatusTone } from "@/modules/listings/inventory/domain";

const TONES: Record<StatusTone, string> = {
  green: "bg-green-100 text-green-800",
  yellow: "bg-yellow-100 text-yellow-800",
  red: "bg-red-100 text-red-800",
  blue: "bg-blue-100 text-blue-800",
  gray: "bg-gray-100 text-gray-800",
};

export function StatusBadge({ status }: Pick<ListingSummary, "status">) {
  const { label, tone } = STATUS_BADGES[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${TONES[tone]}`}>
      {label}
    </span>
  );
}
