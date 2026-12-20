import type { Neighborhood, NeighborhoodBody } from "@/modules/catalogue/neighborhoods/domain";
import {
  describeGatewayContract,
  type GatewayContract,
} from "@/modules/catalogue/shared/adapters/__tests__/describe-gateway-contract";
import { createInMemoryGateway } from "@/modules/catalogue/shared/adapters/in-memory";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import {
  installNeighborhoodsBackend,
  neighborhood,
  type StoredNeighborhood,
} from "@/test/fakes/neighborhoods-backend";
import { describe, expect, it } from "vitest";
import { neighborhoodGateway } from "..";

const KAZANSKI = neighborhood({
  id: 1,
  name_bg: "Казански",
  name_en: "Kazanski",
  slug: "kazanski",
  description: "Тих квартал",
  center_lat: 42.41,
  center_lng: 25.62,
}) as Neighborhood;
const CENTER = neighborhood({ id: 2, name_bg: "Център", name_en: "Center", slug: "center" }) as Neighborhood;

const messages = {
  notFound: "Кварталът не е намерен",
  inUse: "Не можете да изтриете квартал, който има свързани имоти",
};

type NeighborhoodContract = GatewayContract<Neighborhood, NeighborhoodBody, Partial<NeighborhoodBody>>;

const ZHELEZNIK: NeighborhoodBody = {
  name_bg: "Железник",
  name_en: "Zheleznik",
  slug: "zheleznik",
  description: "",
  center_lat: 42.4258,
  center_lng: 25.6345,
  seo_title: "",
  seo_description: "",
  seo_keywords: "",
};

const contract: Omit<NeighborhoodContract, "setUp"> = {
  seed: [KAZANSKI, CENTER],
  create: {
    body: ZHELEZNIK,
    anotherBody: { ...ZHELEZNIK, slug: "zheleznik-2" },
    stored: { ...ZHELEZNIK, description: null, seo_title: null, seo_description: null, seo_keywords: null },
  },
  update: {
    body: { description: "", seo_title: "Имоти в Казански", center_lat: null, center_lng: null },
    stored: { ...KAZANSKI, description: null, seo_title: "Имоти в Казански", center_lat: null, center_lng: null },
  },
  messages,
};

const METHODS = { list: "GET", create: "POST", update: "PUT", remove: "DELETE" } as const;
const STATUSES = { validation: 400, unavailable: 500 } as const;

describeGatewayContract("neighborhoodGateway over HTTP", {
  ...contract,
  setUp: ({ seed, usedIds }) => {
    const backend = installNeighborhoodsBackend(seed as StoredNeighborhood[], { usedIds: usedIds && [...usedIds] });
    return {
      gateway: neighborhoodGateway,
      failNext: (operation, kind) => {
        backend.failNext(METHODS[operation], STATUSES[kind]);
      },
    };
  },
});

describeGatewayContract("in-memory gateway for neighborhoods", {
  ...contract,
  setUp: ({ seed, usedIds }) => {
    const { gateway, failNext } = createInMemoryGateway<Neighborhood, NeighborhoodBody, Partial<NeighborhoodBody>>({
      seed,
      usedIds,
      messages,
      toTerm: (id, body) => ({
        id,
        name_bg: body.name_bg,
        name_en: body.name_en || null,
        slug: body.slug,
        description: body.description || null,
        center_lat: body.center_lat,
        center_lng: body.center_lng,
        amenities: null,
        transport_info: null,
        seo_title: body.seo_title || null,
        seo_description: body.seo_description || null,
        seo_keywords: body.seo_keywords || null,
      }),
      applyUpdate: (term, body) => ({
        ...term,
        ...body,
        ...(body.description !== undefined && { description: body.description || null }),
      }),
    });
    return { gateway, failNext: (operation, kind) => failNext(operation, new CatalogueError(kind, "Грешка")) };
  },
});

describe("neighborhoodGateway – taken slug", () => {
  it("rejects with the server's text and stores nothing", async () => {
    const backend = installNeighborhoodsBackend([KAZANSKI, CENTER] as StoredNeighborhood[]);

    await expect(neighborhoodGateway.create({ ...ZHELEZNIK, slug: CENTER.slug })).rejects.toMatchObject({
      name: "CatalogueError",
      kind: "validation",
      message: "Квартал с този slug вече съществува",
    });
    expect(backend.all()).toEqual([KAZANSKI, CENTER]);
  });
});
