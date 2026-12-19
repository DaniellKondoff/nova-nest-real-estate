import { CatalogueError } from "@/modules/catalogue/shared/domain";
import type { CatalogueRepository, ListingUsage, PublicCache } from "./ports.server";

export interface CrudUseCasesConfig<Term, CreateData, UpdateData> {
  repository: CatalogueRepository<Term, CreateData, UpdateData>;
  usage: ListingUsage;
  cache: PublicCache;
  /** Checks a request body and returns its data, or throws a "validation" CatalogueError. */
  parseCreate: (body: unknown) => CreateData;
  parseUpdate: (body: unknown) => UpdateData;
  messages: { notFound: string; inUse: string };
}

/** What an admin can do with the terms of one context. The order of the checks decides which error is reported. */
export function createCrudUseCases<Term, CreateData, UpdateData>({
  repository,
  usage,
  cache,
  parseCreate,
  parseUpdate,
  messages,
}: CrudUseCasesConfig<Term, CreateData, UpdateData>) {
  const get = async (id: number): Promise<Term> => {
    const term = await repository.findById(id);
    if (term === null) throw new CatalogueError("not-found", messages.notFound);
    return term;
  };

  return {
    list: () => repository.list(),
    get,

    async create(body: unknown): Promise<Term> {
      const term = await repository.insert(parseCreate(body));
      cache.invalidate();
      return term;
    },

    async update(id: number, body: unknown): Promise<Term> {
      const data = parseUpdate(body);
      await get(id);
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
