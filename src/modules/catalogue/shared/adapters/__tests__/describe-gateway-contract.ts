import { describe, expect, it } from "vitest";
import type { GatewayOperation } from "@/modules/catalogue/shared/adapters/in-memory";
import type { CatalogueGateway } from "@/modules/catalogue/shared/application";

export interface GatewayContract<Term extends { id: number }, CreateBody, UpdateBody> {
  /** Builds a fresh gateway over its own copy of the seed. */
  setUp: (options: { seed: readonly Term[]; usedIds?: readonly number[] }) => {
    gateway: CatalogueGateway<Term, CreateBody, UpdateBody>;
    /** Makes the next call of this operation fail as if the server refused the data or broke down. */
    failNext: (operation: GatewayOperation, kind: "validation" | "unavailable") => void;
  };
  /** At least two terms, in the order the server lists them. */
  seed: readonly [Term, Term, ...Term[]];
  /** Give `anotherBody` when the server refuses to store the same body twice, for example because of its slug. */
  create: { body: CreateBody; anotherBody?: CreateBody; stored: Partial<Term> };
  /** A change to the first seed term that leaves its other fields alone. */
  update: { body: UpdateBody; stored: Term };
  messages: { notFound: string; inUse: string };
}

const UNKNOWN_ID = 999;

/** What every catalogue gateway must do. Run it against each implementation, so fakes can't drift from the real one. */
export function describeGatewayContract<Term extends { id: number }, CreateBody, UpdateBody>(
  name: string,
  { setUp, seed, create, update, messages }: GatewayContract<Term, CreateBody, UpdateBody>
) {
  const [first, ...others] = seed;

  describe(`${name} – gateway contract`, () => {
    it("lists the terms in server order", async () => {
      const { gateway } = setUp({ seed });

      expect(await gateway.list()).toEqual(seed);
    });

    it("lists nothing when there are no terms", async () => {
      const { gateway } = setUp({ seed: [] });

      expect(await gateway.list()).toEqual([]);
    });

    it("creates a term with an id of its own", async () => {
      const { gateway } = setUp({ seed });
      await gateway.create(create.body);

      const created = (await gateway.list()).filter((term) => !seed.some(({ id }) => id === term.id));
      expect(created).toHaveLength(1);
      expect(created[0]).toMatchObject(create.stored);
    });

    it("gives every new term a different id", async () => {
      const { gateway } = setUp({ seed });
      await gateway.create(create.body);
      await gateway.create(create.anotherBody ?? create.body);

      const ids = (await gateway.list()).map((term) => term.id);
      expect(new Set(ids).size).toBe(seed.length + 2);
    });

    it("updates only the given fields of only that term", async () => {
      const { gateway } = setUp({ seed });
      await gateway.update(first.id, update.body);

      const terms = await gateway.list();
      expect(terms).toHaveLength(seed.length);
      expect(terms).toEqual(expect.arrayContaining<unknown>([update.stored, ...others]));
    });

    it("removes only that term", async () => {
      const { gateway } = setUp({ seed });
      await gateway.remove(first.id);

      expect(await gateway.list()).toEqual(others);
    });

    it("rejects an update of an unknown term as not-found", async () => {
      const { gateway } = setUp({ seed });

      await expect(gateway.update(UNKNOWN_ID, update.body)).rejects.toMatchObject({
        name: "CatalogueError",
        kind: "not-found",
        message: messages.notFound,
      });
    });

    it("rejects the removal of an unknown term as not-found", async () => {
      const { gateway } = setUp({ seed });

      await expect(gateway.remove(UNKNOWN_ID)).rejects.toMatchObject({
        name: "CatalogueError",
        kind: "not-found",
        message: messages.notFound,
      });
    });

    it("rejects the removal of a term in use and keeps it", async () => {
      const { gateway } = setUp({ seed, usedIds: [first.id] });

      await expect(gateway.remove(first.id)).rejects.toMatchObject({
        name: "CatalogueError",
        kind: "in-use",
        message: messages.inUse,
      });
      expect(await gateway.list()).toEqual(seed);
    });

    it.each([
      ["create", "validation"],
      ["create", "unavailable"],
      ["update", "validation"],
      ["update", "unavailable"],
      ["remove", "unavailable"],
      ["list", "unavailable"],
    ] as const)("rejects a failed %s as %s, changes nothing, and works again afterwards", async (operation, kind) => {
      const { gateway, failNext } = setUp({ seed });
      const run = {
        list: () => gateway.list(),
        create: () => gateway.create(create.body),
        update: () => gateway.update(first.id, update.body),
        remove: () => gateway.remove(first.id),
      }[operation];
      failNext(operation, kind);

      await expect(run()).rejects.toMatchObject({ name: "CatalogueError", kind });
      expect(await gateway.list()).toEqual(seed);
      await expect(run()).resolves.not.toThrow();
    });
  });
}
