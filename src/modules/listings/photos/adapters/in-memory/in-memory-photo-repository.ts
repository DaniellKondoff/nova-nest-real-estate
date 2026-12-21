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
    async listOf(propertyId) {
      return rows.filter((row) => row.property_id === propertyId);
    },
    async delete(propertyId, photoIds) {
      const deleted = rows.filter((row) => row.property_id === propertyId && photoIds.includes(row.id));
      rows = rows.filter((row) => !deleted.includes(row));
      return deleted.map((row) => row.url);
    },
    async makePrimary(photoId) {
      const { property_id } = rows.find((row) => row.id === photoId)!;
      rows = rows.map((row) => (row.property_id === property_id ? { ...row, is_primary: row.id === photoId } : row));
    },
  };
  return { repository, rows: () => rows };
}
