import { useState } from "react";
import { useRouter } from "next/navigation";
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function submit(listing: Listing): Promise<PropertyFieldErrors> {
    setPhotoError(null);
    setSubmitError(null);
    setIsSubmitting(true);
    const result = await submitListing(listing, ports);

    if (result.ok) {
      // The button stays busy until the list has loaded.
      router.push(LIST_PAGE);
      return {};
    }
    if (result.field === "photos") {
      setPhotoError(result.message);
      // Nothing was sent, so the message of an earlier try still holds.
      setSubmitError(submitError);
    } else setSubmitError(result.message);
    setIsSubmitting(false);
    return result.fieldErrors ?? {};
  }

  return { submit, isSubmitting, submitError, photoError };
}
