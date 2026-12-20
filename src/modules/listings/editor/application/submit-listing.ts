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

/** Uploads the new files at the same time, then stores their rows. */
async function addNewPhotos(propertyId: number, { draft, gallery }: Listing, { photos, storage }: ListingPorts) {
  const urls = await Promise.all(gallery.added.map((file) => storage.upload(propertyId, file)));
  const records = planPhotoRecords({ keptCount: gallery.kept.length, urls, title: draft.title_bg });
  if (!(await photos.add(propertyId, records))) {
    throw new ListingError("unavailable", "Грешка при запазване на снимките");
  }
}

/** Takes back a property whose photos failed, so that saving again doesn't add a second one. */
async function undoCreate(propertyId: number, { properties }: ListingPorts, reason: Error): Promise<never> {
  try {
    await properties.remove(propertyId);
  } catch (cause) {
    const stays = "Имотът остана в списъка без снимки. Добавете ги оттам, вместо да запазвате отново.";
    throw new ListingError("unavailable", `${reason.message.replace(/\.?$/, ".")} ${stays}`, { cause });
  }
  throw reason;
}

async function createListing(listing: Listing, ports: ListingPorts) {
  const { id } = await ports.properties.create(listing.draft);
  try {
    await addNewPhotos(id, listing, ports);
  } catch (error) {
    await undoCreate(id, ports, error as Error);
  }
}

/** Every part can be saved again after a failure: what is stored already stays as it is. */
async function updateListing(propertyId: number, listing: Listing, ports: ListingPorts) {
  const { removedIds, added } = listing.gallery;
  await ports.properties.update(propertyId, listing.draft);
  if (removedIds.length > 0 && !(await ports.photos.remove(propertyId, removedIds))) {
    throw new ListingError("unavailable", "Грешка при изтриване на снимките");
  }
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
