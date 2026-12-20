import type { PhotoGateway } from "@/modules/listings/photos/application";
import type { PropertyPhoto } from "@/modules/listings/photos/domain";

/** Photo rows for tests, without a server. */
export function createInMemoryPhotoGateway(stored: Record<number, readonly PropertyPhoto[]> = {}) {
  const photos = new Map(Object.entries(stored).map(([id, rows]) => [Number(id), [...rows]]));
  const refused = new Set<"add" | "remove">();
  let nextId = Math.max(0, ...[...photos.values()].flat().map((photo) => photo.id)) + 1;

  const gateway: PhotoGateway = {
    async add(propertyId, records) {
      if (refused.delete("add")) return false;
      photos.set(propertyId, [...(photos.get(propertyId) ?? []), ...records.map((record) => ({ id: nextId++, ...record }))]);
      return true;
    },
    async remove(propertyId, photoIds) {
      if (refused.delete("remove")) return false;
      photos.set(propertyId, (photos.get(propertyId) ?? []).filter((photo) => !photoIds.includes(photo.id)));
      return true;
    },
  };
  return {
    gateway,
    photosOf: (propertyId: number) => photos.get(propertyId) ?? [],
    /** The server refuses the next call of this kind. */
    refuseNext: (operation: "add" | "remove") => void refused.add(operation),
  };
}
