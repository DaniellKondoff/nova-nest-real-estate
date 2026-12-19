import { CatalogueError } from "@/modules/catalogue/shared/domain";
import type { CatalogueRepository, ListingUsage, PublicCache, SlugLookup } from "./ports.server";

/** The rule that no two terms of a context have the same slug. */
export interface UniqueSlugPolicy<CreateData, UpdateData> {
  lookup: SlugLookup;
  /** The slug in the data, or undefined when an update leaves it as it is. */
  slugOf: (data: CreateData | UpdateData) => string | undefined;
  takenMessage: string;
}

export interface CrudUseCasesConfig<Term, CreateData, UpdateData> {
  repository: CatalogueRepository<Term, CreateData, UpdateData>;
  usage: ListingUsage;
  cache: PublicCache;
  /** Checks a request body and returns its data, or throws a "validation" CatalogueError. */
  parseCreate: (body: unknown) => CreateData;
  parseUpdate: (body: unknown) => UpdateData;
  messages: { notFound: string; inUse: string };
  /** Only for terms that have a slug. */
  uniqueSlug?: UniqueSlugPolicy<CreateData, UpdateData>;
}

/** What an admin can do with the terms of one context. The order of the checks decides which error is reported. */
export function createCrudUseCases<Term, CreateData, UpdateData>({
  repository,
  usage,
  cache,
  parseCreate,
  parseUpdate,
  messages,
  uniqueSlug,
}: CrudUseCasesConfig<Term, CreateData, UpdateData>) {
  const get = async (id: number): Promise<Term> => {
    const term = await repository.findById(id);
    if (term === null) throw new CatalogueError("not-found", messages.notFound);
    return term;
  };

  /** A term may keep its own slug when it is updated. */
  const requireFreeSlug = async (data: CreateData | UpdateData, ownId?: number): Promise<void> => {
    const slug = uniqueSlug?.slugOf(data);
    if (!uniqueSlug || slug === undefined) return;
    const takenBy = await uniqueSlug.lookup.findIdBySlug(slug);
    if (takenBy !== null && takenBy !== ownId) throw new CatalogueError("slug-taken", uniqueSlug.takenMessage);
  };

  return {
    list: () => repository.list(),
    get,

    async create(body: unknown): Promise<Term> {
      const data = parseCreate(body);
      await requireFreeSlug(data);
      const term = await repository.insert(data);
      cache.invalidate();
      return term;
    },

    async update(id: number, body: unknown): Promise<Term> {
      const data = parseUpdate(body);
      await get(id);
      await requireFreeSlug(data, id);
      const term = await repository.update(id, data);
      cache.invalidate();
      return term;
    },

    /** A term that any listing uses can't be deleted. */
    async remove(id: number): Promise<void> {
      await get(id);
      if (await usage.isUsed(id)) throw new CatalogueError("in-use", messages.inUse);
      await repository.delete(id);
      cache.invalidate();
    },
  };
}
