import type { CatalogueGateway } from "@/modules/catalogue/shared/application";
import { CatalogueError } from "@/modules/catalogue/shared/domain";

export interface InMemoryGatewayConfig<Term, CreateBody, UpdateBody> {
  seed: readonly Term[];
  /** Ids that listings use, so they can't be removed. */
  usedIds?: readonly number[];
  messages: { notFound: string; inUse: string };
  toTerm: (id: number, body: CreateBody) => Term;
  applyUpdate: (term: Term, body: UpdateBody) => Term;
}

export type GatewayOperation = "list" | "create" | "update" | "remove";

/** A gateway for unit tests, without HTTP. New terms go to the end of the list. */
export function createInMemoryGateway<Term extends { id: number }, CreateBody, UpdateBody>({
  seed,
  usedIds = [],
  messages,
  toTerm,
  applyUpdate,
}: InMemoryGatewayConfig<Term, CreateBody, UpdateBody>) {
  let terms = [...seed];
  let nextId = Math.max(0, ...terms.map((term) => term.id)) + 1;
  const failures = new Map<GatewayOperation, CatalogueError>();

  const failIfScheduled = (operation: GatewayOperation) => {
    const error = failures.get(operation);
    failures.delete(operation);
    if (error) throw error;
  };
  const requireTerm = (id: number) => {
    if (!terms.some((term) => term.id === id)) throw new CatalogueError("not-found", messages.notFound);
  };

  const gateway: CatalogueGateway<Term, CreateBody, UpdateBody> = {
    async list() {
      failIfScheduled("list");
      return [...terms];
    },
    async create(body) {
      failIfScheduled("create");
      terms = [...terms, toTerm(nextId++, body)];
    },
    async update(id, body) {
      failIfScheduled("update");
      requireTerm(id);
      terms = terms.map((term) => (term.id === id ? applyUpdate(term, body) : term));
    },
    async remove(id) {
      failIfScheduled("remove");
      requireTerm(id);
      if (usedIds.includes(id)) throw new CatalogueError("in-use", messages.inUse);
      terms = terms.filter((term) => term.id !== id);
    },
  };

  return {
    gateway,
    /** The next call of this operation rejects with the given error and changes nothing. */
    failNext: (operation: GatewayOperation, error: CatalogueError) => {
      failures.set(operation, error);
    },
  };
}
