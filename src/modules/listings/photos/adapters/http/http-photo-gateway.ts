import type { PhotoGateway } from "@/modules/listings/photos/application";

async function send(method: "POST" | "DELETE", propertyId: number, body: object): Promise<boolean> {
  const response = await fetch(`/api/admin/properties/${propertyId}/images`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.ok;
}

export const httpPhotoGateway: PhotoGateway = {
  add: (propertyId, images) => send("POST", propertyId, { images }),
  remove: (propertyId, imageIds) => send("DELETE", propertyId, { imageIds }),
};
