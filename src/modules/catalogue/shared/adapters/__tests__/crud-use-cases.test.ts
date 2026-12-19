// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createInMemoryRepository } from "@/modules/catalogue/shared/adapters/in-memory";
import { createCrudUseCases } from "@/modules/catalogue/shared/application/crud-use-cases";
import type { SlugLookup } from "@/modules/catalogue/shared/application/ports.server";
import { CatalogueError } from "@/modules/catalogue/shared/domain";

type Term = { id: number; name: string; icon: string | null };
type Data = { name: string; icon: string | null };

const PARKING: Term = { id: 1, name: "Паркинг", icon: "car" };
const ELEVATOR: Term = { id: 2, name: "Асансьор", icon: null };
const UNKNOWN_ID = 999;

const INVALID = { kind: "validation", message: "Невалидни данни" };
const NOT_FOUND = { kind: "not-found", message: "Няма такъв" };
const IN_USE = { kind: "in-use", message: "Използва се" };
const BROKEN = new CatalogueError("unavailable", "Базата не отговаря");

function parse<Parsed>(body: unknown): Parsed {
  if (body === "невалидно") throw new CatalogueError("validation", "Невалидни данни");
  return body as Parsed;
}

function setUp({ usedIds = [] as number[] } = {}) {
  const repository = createInMemoryRepository<Term, Data, Partial<Data>>({
    seed: [PARKING, ELEVATOR],
    toTerm: (id, data) => ({ id, ...data }),
    applyUpdate: (term, data) => ({ ...term, ...data }),
  });
  /** What the public pages would show: the names as they were at the last invalidation. */
  const publicPages: { names?: Promise<string[]> } = {};
  const useCases = createCrudUseCases({
    repository,
    usage: { isUsed: async (id) => usedIds.includes(id) },
    cache: {
      invalidate: () => {
        publicPages.names = repository.list().then((terms) => terms.map((term) => term.name));
      },
    },
    parseCreate: parse<Data>,
    parseUpdate: parse<Partial<Data>>,
    messages: { notFound: "Няма такъв", inUse: "Използва се" },
  });
  return { repository, useCases, publicPages };
}

describe("crud use cases – read", () => {
  it("lists the terms in the repository's order", async () => {
    expect(await setUp().useCases.list()).toEqual([PARKING, ELEVATOR]);
  });

  it("gets one term", async () => {
    expect(await setUp().useCases.get(ELEVATOR.id)).toEqual(ELEVATOR);
  });

  it("rejects an unknown id as not-found", async () => {
    await expect(setUp().useCases.get(UNKNOWN_ID)).rejects.toMatchObject(NOT_FOUND);
  });
});

describe("crud use cases – create", () => {
  it("stores the term, returns it and then refreshes the public pages", async () => {
    const { repository, useCases, publicPages } = setUp();

    expect(await useCases.create({ name: "Гараж", icon: null })).toEqual({ id: 3, name: "Гараж", icon: null });
    expect(await repository.list()).toHaveLength(3);
    expect(await publicPages.names).toEqual(["Паркинг", "Асансьор", "Гараж"]);
  });

  it("stores nothing when the body is invalid", async () => {
    const { repository, useCases, publicPages } = setUp();

    await expect(useCases.create("невалидно")).rejects.toMatchObject(INVALID);
    expect(await repository.list()).toHaveLength(2);
    expect(publicPages.names).toBeUndefined();
  });

  it("leaves the public pages alone when the database fails", async () => {
    const { repository, useCases, publicPages } = setUp();
    repository.insert = () => Promise.reject(BROKEN);

    await expect(useCases.create({ name: "Гараж", icon: null })).rejects.toBe(BROKEN);
    expect(publicPages.names).toBeUndefined();
  });
});

describe("crud use cases – update", () => {
  it("changes only the given fields, returns the term and then refreshes the public pages", async () => {
    const { repository, useCases, publicPages } = setUp();

    expect(await useCases.update(PARKING.id, { name: "Гараж" })).toEqual({ ...PARKING, name: "Гараж" });
    expect(await repository.list()).toEqual([{ ...PARKING, name: "Гараж" }, ELEVATOR]);
    expect(await publicPages.names).toEqual(["Гараж", "Асансьор"]);
  });

  it("rejects an unknown id as not-found", async () => {
    const { useCases, publicPages } = setUp();

    await expect(useCases.update(UNKNOWN_ID, { name: "Гараж" })).rejects.toMatchObject(NOT_FOUND);
    expect(publicPages.names).toBeUndefined();
  });

  it("reports an invalid body before an unknown id", async () => {
    await expect(setUp().useCases.update(UNKNOWN_ID, "невалидно")).rejects.toMatchObject(INVALID);
  });

  it("leaves the public pages alone when the database fails", async () => {
    const { repository, useCases, publicPages } = setUp();
    repository.update = () => Promise.reject(BROKEN);

    await expect(useCases.update(PARKING.id, { name: "Гараж" })).rejects.toBe(BROKEN);
    expect(publicPages.names).toBeUndefined();
  });
});

describe("crud use cases – remove", () => {
  it("deletes the term and then refreshes the public pages", async () => {
    const { repository, useCases, publicPages } = setUp();
    await useCases.remove(PARKING.id);

    expect(await repository.list()).toEqual([ELEVATOR]);
    expect(await publicPages.names).toEqual(["Асансьор"]);
  });

  it("keeps a term that a listing uses", async () => {
    const { repository, useCases, publicPages } = setUp({ usedIds: [PARKING.id] });

    await expect(useCases.remove(PARKING.id)).rejects.toMatchObject(IN_USE);
    expect(await repository.list()).toEqual([PARKING, ELEVATOR]);
    expect(publicPages.names).toBeUndefined();
  });

  it("reports an unknown id before asking whether it is used", async () => {
    await expect(setUp({ usedIds: [UNKNOWN_ID] }).useCases.remove(UNKNOWN_ID)).rejects.toMatchObject(NOT_FOUND);
  });

  it("leaves the public pages alone when the database fails", async () => {
    const { repository, useCases, publicPages } = setUp();
    repository.delete = () => Promise.reject(BROKEN);

    await expect(useCases.remove(PARKING.id)).rejects.toBe(BROKEN);
    expect(publicPages.names).toBeUndefined();
  });
});

describe("crud use cases – unique slug", () => {
  type Page = { id: number; slug: string; title: string };
  type PageData = Omit<Page, "id">;

  const HOME: Page = { id: 1, slug: "home", title: "Начало" };
  const ABOUT: Page = { id: 2, slug: "about", title: "За нас" };
  const SLUG_TAKEN = { kind: "slug-taken", message: "Заето" };

  function setUpPages() {
    const repository = createInMemoryRepository<Page, PageData, Partial<PageData>>({
      seed: [HOME, ABOUT],
      toTerm: (id, data) => ({ id, ...data }),
      applyUpdate: (page, data) => ({ ...page, ...data }),
    });
    const lookup: SlugLookup = {
      findIdBySlug: async (slug) => (await repository.list()).find((page) => page.slug === slug)?.id ?? null,
    };
    const useCases = createCrudUseCases({
      repository,
      usage: { isUsed: async () => false },
      cache: { invalidate() {} },
      parseCreate: parse<PageData>,
      parseUpdate: parse<Partial<PageData>>,
      messages: { notFound: "Няма такъв", inUse: "Използва се" },
      uniqueSlug: { lookup, slugOf: (page) => page.slug, takenMessage: "Заето" },
    });
    return { repository, lookup, useCases };
  }

  it("creates a term with a free slug", async () => {
    expect(await setUpPages().useCases.create({ slug: "contact", title: "Контакти" })).toMatchObject({ id: 3 });
  });

  it("stores nothing when the slug of a new term is taken", async () => {
    const { repository, useCases } = setUpPages();

    await expect(useCases.create({ slug: "home", title: "Друго" })).rejects.toMatchObject(SLUG_TAKEN);
    expect(await repository.list()).toEqual([HOME, ABOUT]);
  });

  it("changes nothing when an update takes the slug of another term", async () => {
    const { repository, useCases } = setUpPages();

    await expect(useCases.update(HOME.id, { slug: "about" })).rejects.toMatchObject(SLUG_TAKEN);
    expect(await repository.list()).toEqual([HOME, ABOUT]);
  });

  it("lets an update send the term's own slug, a free slug or no slug", async () => {
    const { useCases } = setUpPages();

    expect(await useCases.update(HOME.id, { slug: "home", title: "Първа" })).toMatchObject({ title: "Първа" });
    expect(await useCases.update(HOME.id, { slug: "start" })).toMatchObject({ slug: "start" });
    expect(await useCases.update(HOME.id, { title: "Начална" })).toMatchObject({ slug: "start", title: "Начална" });
  });

  it("saves an update without a slug even when slugs can't be looked up", async () => {
    const { lookup, useCases } = setUpPages();
    lookup.findIdBySlug = () => Promise.reject(BROKEN);

    expect(await useCases.update(HOME.id, { title: "Начална" })).toEqual({ ...HOME, title: "Начална" });
  });

  it("reports an invalid body first, then an unknown id, then a taken slug", async () => {
    const { useCases } = setUpPages();

    await expect(useCases.create("невалидно")).rejects.toMatchObject(INVALID);
    await expect(useCases.update(UNKNOWN_ID, "невалидно")).rejects.toMatchObject(INVALID);
    await expect(useCases.update(UNKNOWN_ID, { slug: "about" })).rejects.toMatchObject(NOT_FOUND);
  });
});

describe("in-memory repository", () => {
  it("gives every new term a different id, also when it starts empty", async () => {
    const repository = createInMemoryRepository<Term, Data, Partial<Data>>({
      seed: [],
      toTerm: (id, data) => ({ id, ...data }),
      applyUpdate: (term) => term,
    });
    await repository.insert({ name: "Гараж", icon: null });
    await repository.insert({ name: "Мазе", icon: null });

    expect((await repository.list()).map((term) => term.id)).toEqual([1, 2]);
  });

  it("refuses to update a term it doesn't have", async () => {
    await expect(setUp().repository.update(UNKNOWN_ID, {})).rejects.toThrow("No term with id 999");
  });
});
