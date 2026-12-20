import type { PhotoRepository } from "@/modules/listings/photos/application/ports.server";
import type { PropertyPhoto } from "@/modules/listings/photos/domain";

type StoredPhoto = PropertyPhoto & { property_id: number };

/** Photo rows for unit tests, without a database. */
export function createInMemoryPhotoRepository({ propertyIds = [], photos = [] }: { propertyIds?: number[]; photos?: StoredPhoto[] } = {}) {
  let rows = [...photos];

  const repository: PhotoRepository = {
    async propertyExists(propertyId) {
      return propertyIds.includes(propertyId);
    },
    async insert(propertyId, records) {
      const firstId = Math.max(0, ...rows.map((row) => row.id)) + 1;
      const added = records.map((record, index) => ({ id: firstId + index, property_id: propertyId, ...record }));
      rows.push(...added);
      return added;
    },
    async delete(photoIds) {
      rows = rows.filter((row) => !photoIds.includes(row.id));
    },
  };
  return { repository, rows: () => rows };
}
