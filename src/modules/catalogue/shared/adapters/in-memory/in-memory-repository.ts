import type { CatalogueRepository } from "@/modules/catalogue/shared/application/ports.server";

export interface InMemoryRepositoryConfig<Term, CreateData, UpdateData> {
  seed: readonly Term[];
  toTerm: (id: number, data: CreateData) => Term;
  applyUpdate: (term: Term, data: UpdateData) => Term;
}

/** A repository for unit tests, without a database. New terms go to the end of the list. */
export function createInMemoryRepository<Term extends { id: number }, CreateData, UpdateData>({
  seed,
  toTerm,
  applyUpdate,
}: InMemoryRepositoryConfig<Term, CreateData, UpdateData>): CatalogueRepository<Term, CreateData, UpdateData> {
  const terms = new Map(seed.map((term) => [term.id, term]));
  let nextId = Math.max(0, ...terms.keys()) + 1;

  return {
    async list() {
      return [...terms.values()];
    },
    async findById(id) {
      return terms.get(id) ?? null;
    },
    async insert(data) {
      const term = toTerm(nextId++, data);
      terms.set(term.id, term);
      return term;
    },
    async update(id, data) {
      const term = terms.get(id);
      if (!term) throw new Error(`No term with id ${id}`);
      const updated = applyUpdate(term, data);
      terms.set(id, updated);
      return updated;
    },
    async delete(id) {
      terms.delete(id);
    },
  };
}
