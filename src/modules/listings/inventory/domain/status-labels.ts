import type { ListingStatus } from "@/modules/listings/shared/domain";

export type StatusTone = "green" | "yellow" | "red" | "blue" | "gray";

/** The status of one listing. */
export const STATUS_BADGES: Record<ListingStatus, { label: string; tone: StatusTone }> = {
  available: { label: "Наличен", tone: "green" },
  under_offer: { label: "В процес", tone: "yellow" },
  sold: { label: "Продаден", tone: "red" },
  rented: { label: "Отдаден", tone: "blue" },
  archived: { label: "Архивиран", tone: "gray" },
};

/** The status of many listings, as the filter offers it. */
export const STATUS_FILTERS: readonly { status: ListingStatus; label: string }[] = [
  { status: "available", label: "Налични" },
  { status: "under_offer", label: "В процес" },
  { status: "sold", label: "Продадени" },
  { status: "rented", label: "Отдадени" },
  { status: "archived", label: "Архивирани" },
];
