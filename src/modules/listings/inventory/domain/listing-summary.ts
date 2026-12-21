import type { ListingStatus } from "@/modules/listings/shared/domain";

/** One listing as the admin's list shows it. */
export interface ListingSummary {
  id: number;
  title: string;
  priceEur: number | null;
  priceBgn: number | null;
  status: ListingStatus;
  viewCount: number | null;
  categoryName: string | null;
  neighborhoodName: string | null;
  thumbnailUrl: string;
}

const NO_PHOTO = "/images/logo.png";

/** The main photo, else the first one, else the logo. */
export function thumbnailOf(photos: readonly { url: string; is_primary: boolean | null }[]): string {
  const photo = photos.find(({ is_primary }) => is_primary) ?? photos[0];
  return photo?.url || NO_PHOTO;
}
