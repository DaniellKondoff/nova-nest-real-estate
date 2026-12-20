import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminToast } from "@/components/admin/AdminToast";
import { submitListing, type Listing, type ListingPorts } from "@/modules/listings/editor/application";
import { photoGateway, photoStorage } from "@/modules/listings/photos";
import { propertyGateway, type PropertyFieldErrors } from "@/modules/listings/property";

const LIST_PAGE = "/admin/properties/";
const BROWSER_PORTS: ListingPorts = { properties: propertyGateway, photos: photoGateway, storage: photoStorage };

/**
 * Saves the form, goes to the list of properties when that worked, and keeps the message when it didn't.
 * submit() answers what the server found wrong with the fields.
 */
export function usePropertySubmit(ports: ListingPorts = BROWSER_PORTS) {
  const router = useRouter();
  const toast = useAdminToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Saved, and on the way to the list. */
  const [isSaved, setIsSaved] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function submit(listing: Listing): Promise<PropertyFieldErrors> {
    setPhotoError(null);
    setSubmitError(null);
    setIsSubmitting(true);
    const result = await submitListing(listing, ports);
    setIsSubmitting(false);

    if (result.ok) {
      setIsSaved(true);
      toast.success(listing.propertyId === undefined ? "Имотът е добавен" : "Промените са запазени");
      router.push(LIST_PAGE);
      return {};
    }
    if (result.field === "photos") {
      setPhotoError(result.message);
      // Nothing was sent, so the message of an earlier try still holds.
      setSubmitError(submitError);
    } else setSubmitError(result.message);
    return result.fieldErrors ?? {};
  }

  return { submit, isSubmitting, isSaved, submitError, photoError };
}
