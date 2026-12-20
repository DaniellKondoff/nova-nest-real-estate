import { describe, expect, it } from "vitest";
import { httpPhotoGateway } from "@/modules/listings/photos/adapters/http/http-photo-gateway";
import { createInMemoryPhotoGateway } from "@/modules/listings/photos/adapters/in-memory";
import type { PhotoGateway } from "@/modules/listings/photos/application";
import type { PhotoRecord, PropertyPhoto } from "@/modules/listings/photos/domain";
import { installPropertiesBackend, photo, property } from "@/test/fakes/properties-backend";

interface GatewayUnderTest {
  gateway: PhotoGateway;
  photosOf(propertyId: number): readonly PropertyPhoto[];
  refuseNext(operation: "add" | "remove"): void;
}

const STORED = [photo({ id: 1, property_id: 7, is_primary: true }), photo({ id: 2, property_id: 7, sort_order: 1 })];
const NEW: PhotoRecord = { url: "/nova.jpg", alt_text_bg: "Къща", is_primary: false, sort_order: 2 };

/** What every PhotoGateway does, so tests on the in-memory one say something about the real one. */
function describePhotoGatewayContract(name: string, setUp: () => GatewayUnderTest) {
  describe(`${name} photo gateway`, () => {
    it("adds photos to the property", async () => {
      const { gateway, photosOf } = setUp();

      expect(await gateway.add(7, [NEW])).toBe(true);
      expect(photosOf(7)).toHaveLength(3);
      expect(photosOf(7)[2]).toMatchObject({ id: 3, ...NEW });
    });

    it("removes photos by id", async () => {
      const { gateway, photosOf } = setUp();

      expect(await gateway.remove(7, [1])).toBe(true);
      expect(photosOf(7).map((stored) => stored.id)).toEqual([2]);
    });

    it.each(["add", "remove"] as const)("answers false and changes nothing when the server refuses to %s", async (operation) => {
      const { gateway, photosOf, refuseNext } = setUp();
      refuseNext(operation);

      expect(await (operation === "add" ? gateway.add(7, [NEW]) : gateway.remove(7, [1]))).toBe(false);
      expect(photosOf(7).map((stored) => stored.id)).toEqual([1, 2]);
    });
  });
}

function setUpHttp() {
  const backend = installPropertiesBackend({ properties: [property({ id: 7 })], photos: STORED });
  return {
    gateway: httpPhotoGateway,
    photosOf: backend.photosOf,
    refuseNext: (operation: "add" | "remove") => void backend.failNext(operation === "add" ? "addPhotos" : "removePhotos"),
    backend,
  };
}

describePhotoGatewayContract("HTTP", setUpHttp);
describePhotoGatewayContract("in-memory", () => createInMemoryPhotoGateway({ 7: STORED }));

describe("HTTP photo gateway", () => {
  it("rejects when there is no connection", async () => {
    const { gateway, backend } = setUpHttp();
    backend.failNext("addPhotos", 0);

    await expect(gateway.add(7, [NEW])).rejects.toThrow("Failed to fetch");
  });
});
