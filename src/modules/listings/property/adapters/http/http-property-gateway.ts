import type { PropertyGateway } from "@/modules/listings/property/application";
import type { PropertyDraft, PropertyFieldErrors } from "@/modules/listings/property/domain";
import { ListingError, type ListingErrorKind } from "@/modules/listings/shared/domain";

const errorKind = (status: number): ListingErrorKind =>
  status === 400 ? "validation" : status === 404 ? "not-found" : "unavailable";

/** The server lists its problems as { path, message }; a field shows its first one. */
function fieldErrors(details: unknown): PropertyFieldErrors {
  const issues = Array.isArray(details) ? (details as { path: string[]; message: string }[]) : [];
  return Object.fromEntries(issues.toReversed().map(({ path, message }) => [path[0], message]));
}

/** Sends the draft. `failed` is the message for a refusal that comes without one. */
async function send(method: "POST" | "PUT", url: string, draft: PropertyDraft, failed: string): Promise<Response> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(draft),
  });
  if (!response.ok) {
    const { error, details } = await response.json();
    throw new ListingError(errorKind(response.status), error || failed, { details: fieldErrors(details) });
  }
  return response;
}

export const httpPropertyGateway: PropertyGateway = {
  async create(draft) {
    const response = await send("POST", "/api/admin/properties", draft, "Грешка при запазване на имота");
    return (await response.json()).property;
  },
  async update(id, draft) {
    await send("PUT", `/api/admin/properties/${id}`, draft, "Грешка при обновяване на имота");
  },
};
