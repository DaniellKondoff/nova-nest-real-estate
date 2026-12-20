import { describe, expect, it } from "vitest";
import { httpPropertyGateway } from "@/modules/listings/property/adapters/http/http-property-gateway";
import { createInMemoryPropertyGateway } from "@/modules/listings/property/adapters/in-memory";
import type { PropertyGateway } from "@/modules/listings/property/application";
import type { PropertyDraft } from "@/modules/listings/property/domain";
import { installPropertiesBackend, property } from "@/test/fakes/properties-backend";

const DRAFT: PropertyDraft = {
  title_bg: "Къща с двор",
  description_bg: "Двуетажна къща с голям двор.",
  address_bg: "ул. Бор 3",
  price_eur: 180000,
  operation_type: "sale",
  status: "available",
  category_id: 4,
  neighborhood_id: 2,
  features: [12],
};

interface GatewayUnderTest {
  gateway: PropertyGateway;
  titleOf(id: number): string | undefined;
  count(): number;
  failNext(message: string, operation?: "save" | "remove"): void;
}

/** What every PropertyGateway does, so tests on the in-memory one say something about the real one. */
function describePropertyGatewayContract(name: string, setUp: () => GatewayUnderTest) {
  describe(`${name} property gateway`, () => {
    it("creates a property and answers its id", async () => {
      const { gateway, titleOf, count } = setUp();
      const { id } = await gateway.create(DRAFT);

      expect(titleOf(id)).toBe("Къща с двор");
      expect(count()).toBe(2);
    });

    it("updates a property", async () => {
      const { gateway, titleOf, count } = setUp();
      await gateway.update(7, { ...DRAFT, title_bg: "Къща с басейн" });

      expect(titleOf(7)).toBe("Къща с басейн");
      expect(count()).toBe(1);
    });

    it("removes a property, or rejects with the server's message", async () => {
      const { gateway, count, failNext } = setUp();
      failNext("Няма база", "remove");
      await expect(gateway.remove(7)).rejects.toMatchObject({ kind: "unavailable", message: "Няма база" });
      expect(count()).toBe(1);
      await gateway.remove(7);

      expect(count()).toBe(0);
    });

    it.each(["create", "update"] as const)("%s rejects with the server's message", async (operation) => {
      const { gateway, titleOf, count, failNext } = setUp();
      const save = (draft: PropertyDraft) => (operation === "create" ? gateway.create(draft) : gateway.update(7, draft));

      await expect(save({ ...DRAFT, category_id: NaN })).rejects.toMatchObject({
        name: "ListingError",
        kind: "validation",
        message: "Невалидни данни",
        details: { category_id: "Изберете тип имот" },
      });
      failNext("Няма база");
      await expect(save(DRAFT)).rejects.toMatchObject({ name: "ListingError", kind: "unavailable", message: "Няма база" });
      expect(titleOf(7)).toBe("Стара къща");
      expect(count()).toBe(1);
    });
  });
}

function setUpHttp() {
  const backend = installPropertiesBackend({ properties: [property({ id: 7, title_bg: "Стара къща" })] });
  return {
    gateway: httpPropertyGateway,
    titleOf: (id: number) => backend.properties().find((row) => row.id === id)?.title_bg,
    count: () => backend.properties().length,
    failNext(message: string, operation: "save" | "remove" = "save") {
      if (operation === "remove") return void backend.failNext("delete", 500, message);
      backend.failNext("create", 500, message);
      backend.failNext("update", 500, message);
    },
    backend,
  };
}

describePropertyGatewayContract("HTTP", setUpHttp);
describePropertyGatewayContract("in-memory", () => {
  const memory = createInMemoryPropertyGateway({ 7: { ...DRAFT, title_bg: "Стара къща" } });
  return { ...memory, titleOf: (id) => memory.property(id)?.title_bg };
});

describe("HTTP property gateway", () => {
  it("sends emptied numbers (NaN) as nothing", async () => {
    const { gateway, backend } = setUpHttp();
    await gateway.create({ ...DRAFT, rooms: NaN, floor: NaN });

    expect(backend.properties()[1]).toMatchObject({ rooms: null, floor: null });
  });

  it("gives the first problem of each field", async () => {
    const { gateway, backend } = setUpHttp();
    backend.refuseNext("create", [
      ["floor", "Първо"],
      ["floor", "Второ"],
      ["title_bg", "Друго"],
    ]);

    await expect(gateway.create(DRAFT)).rejects.toMatchObject({ details: { floor: "Първо", title_bg: "Друго" } });
  });

  it("has its own messages for a refusal without one", async () => {
    const { gateway, backend } = setUpHttp();
    backend.failNext("create", 502, null);
    backend.failNext("update", 404, null);
    backend.failNext("delete", 500, null);

    await expect(gateway.remove(7)).rejects.toMatchObject({ kind: "unavailable", message: "Грешка при изтриване на имота" });
    await expect(gateway.create(DRAFT)).rejects.toMatchObject({ kind: "unavailable", message: "Грешка при запазване на имота" });
    await expect(gateway.update(7, DRAFT)).rejects.toMatchObject({ kind: "not-found", message: "Грешка при обновяване на имота" });
  });

  it("quirk: without a connection it passes on the browser's own error", async () => {
    const { gateway, backend } = setUpHttp();
    backend.failNext("create", 0);

    await expect(gateway.create(DRAFT)).rejects.toThrow("Failed to fetch");
  });
});
