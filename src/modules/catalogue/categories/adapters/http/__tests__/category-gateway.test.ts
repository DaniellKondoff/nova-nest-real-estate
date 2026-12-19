import type { Category, CategoryDraft } from "@/modules/catalogue/categories/domain";
import {
  describeGatewayContract,
  type GatewayContract,
} from "@/modules/catalogue/shared/adapters/__tests__/describe-gateway-contract";
import { createInMemoryGateway } from "@/modules/catalogue/shared/adapters/in-memory";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import { category, installCategoriesBackend, type StoredCategory } from "@/test/fakes/categories-backend";
import { describe, expect, it } from "vitest";
import { categoryGateway } from "..";

const HOUSES = category({ id: 1, name_bg: "Къщи", name_en: "Houses", slug: "kashti", icon: "house", sort_order: 1 });
const PLOTS = category({ id: 2, name_bg: "Парцели", slug: "partseli", sort_order: 2 });

const messages = {
  notFound: "Категорията не е намерена",
  inUse: "Не можете да изтриете категория, която има свързани имоти",
};

type CategoryContract = GatewayContract<Category, CategoryDraft, Partial<CategoryDraft>>;

const GARAGES: CategoryDraft = { name_bg: "Гаражи", name_en: "", slug: "garazhi", icon: "", is_active: false };

const contract: Omit<CategoryContract, "setUp"> = {
  seed: [HOUSES, PLOTS],
  create: {
    body: GARAGES,
    anotherBody: { ...GARAGES, name_bg: "Офиси", slug: "ofisi" },
    stored: { name_bg: "Гаражи", name_en: null, slug: "garazhi", icon: null, is_active: false, sort_order: 0 },
  },
  update: {
    body: { is_active: false, name_en: "" },
    stored: { ...HOUSES, is_active: false, name_en: null },
  },
  messages,
};

const METHODS = { list: "GET", create: "POST", update: "PUT", remove: "DELETE" } as const;
const STATUSES = { validation: 400, unavailable: 500 } as const;

describeGatewayContract("categoryGateway over HTTP", {
  ...contract,
  setUp: ({ seed, usedIds }) => {
    const backend = installCategoriesBackend(seed as StoredCategory[], { usedIds: usedIds && [...usedIds] });
    return {
      gateway: categoryGateway,
      failNext: (operation, kind) => {
        backend.failNext(METHODS[operation], STATUSES[kind]);
      },
    };
  },
});

describeGatewayContract("in-memory gateway for categories", {
  ...contract,
  setUp: ({ seed, usedIds }) => {
    const { gateway, failNext } = createInMemoryGateway<Category, CategoryDraft, Partial<CategoryDraft>>({
      seed,
      usedIds,
      messages,
      toTerm: (id, body) => ({
        ...body,
        id,
        name_en: body.name_en || null,
        icon: body.icon || null,
        sort_order: 0,
        created_at: "2026-06-01T00:00:00Z",
      }),
      applyUpdate: (term, body) => ({
        ...term,
        ...body,
        ...(body.name_en !== undefined && { name_en: body.name_en || null }),
        ...(body.icon !== undefined && { icon: body.icon || null }),
      }),
    });
    return { gateway, failNext: (operation, kind) => failNext(operation, new CatalogueError(kind, "Грешка")) };
  },
});

describe("categoryGateway – taken slug", () => {
  it("rejects with the server's text and stores nothing", async () => {
    const backend = installCategoriesBackend([HOUSES, PLOTS]);

    await expect(categoryGateway.create({ ...GARAGES, slug: HOUSES.slug })).rejects.toMatchObject({
      name: "CatalogueError",
      kind: "validation",
      message: "Категория с този slug вече съществува",
    });
    expect(backend.all()).toEqual([HOUSES, PLOTS]);
  });
});
