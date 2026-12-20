import type { PhotoGateway, PhotoStorage } from "@/modules/listings/photos/application";
import { checkGallery, planPhotoRecords, type GalleryDraft } from "@/modules/listings/photos/domain";
import type { PropertyGateway } from "@/modules/listings/property/application";
import type { PropertyDraft, PropertyFieldErrors } from "@/modules/listings/property/domain";
import { ListingError } from "@/modules/listings/shared/domain";

export interface Listing {
  /** Undefined for a new listing. */
  propertyId?: number;
  draft: PropertyDraft;
  gallery: GalleryDraft<File>;
}

export interface ListingPorts {
  properties: PropertyGateway;
  photos: PhotoGateway;
  storage: PhotoStorage;
}

/** `field` tells where the message belongs; without it, it is about the whole form. */
export type SubmitResult =
  | { ok: true }
  | { ok: false; field?: "photos"; message: string; fieldErrors?: PropertyFieldErrors };

/** Uploads the new files at the same time, then stores their rows. Answers whether the server stored them. */
async function addNewPhotos(propertyId: number, { draft, gallery }: Listing, { photos, storage }: ListingPorts) {
  const urls = await Promise.all(gallery.added.map((file) => storage.upload(propertyId, file)));
  return photos.add(propertyId, planPhotoRecords({ keptCount: gallery.kept.length, urls, title: draft.title_bg }));
}

/** When the photos fail, the property is stored already. */
async function createListing(listing: Listing, ports: ListingPorts) {
  const { id } = await ports.properties.create(listing.draft);
  if (!(await addNewPhotos(id, listing, ports))) {
    throw new ListingError("unavailable", "Грешка при запазване на снимките");
  }
}

/** A refusal to remove or store photos is ignored; only a failed upload is reported. */
async function updateListing(propertyId: number, listing: Listing, ports: ListingPorts) {
  const { removedIds, added } = listing.gallery;
  await ports.properties.update(propertyId, listing.draft);
  if (removedIds.length > 0) await ports.photos.remove(propertyId, removedIds);
  if (added.length > 0) await addNewPhotos(propertyId, listing, ports);
}

/** Saves a listing: first the property, then its photos. */
export async function submitListing(listing: Listing, ports: ListingPorts): Promise<SubmitResult> {
  const photoProblem = checkGallery(listing.gallery);
  if (photoProblem) return { ok: false, field: "photos", message: photoProblem };

  try {
    if (listing.propertyId === undefined) await createListing(listing, ports);
    else await updateListing(listing.propertyId, listing, ports);
    return { ok: true };
  } catch (error) {
    console.error("Error submitting form:", error);
    const refused = error instanceof ListingError && error.kind === "validation";
    return {
      ok: false,
      message: (error as Error).message,
      ...(refused && { fieldErrors: error.details as PropertyFieldErrors }),
    };
  }
}
