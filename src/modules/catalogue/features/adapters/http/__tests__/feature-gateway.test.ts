import type { Feature, FeatureDraft } from "@/modules/catalogue/features/domain";
import {
  describeGatewayContract,
  type GatewayContract,
} from "@/modules/catalogue/shared/adapters/__tests__/describe-gateway-contract";
import { createInMemoryGateway } from "@/modules/catalogue/shared/adapters/in-memory";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import { feature, installFeaturesBackend, type StoredFeature } from "@/test/fakes/features-backend";
import { featureGateway } from "..";

const PARKING = feature({ id: 1, name_bg: "Паркинг", name_en: "Parking", icon: "car", sort_order: 1 });
const ELEVATOR = feature({ id: 2, name_bg: "Асансьор", category: "building", sort_order: 2 });

const messages = {
  notFound: "Характеристиката не е намерена",
  inUse: "Не можете да изтриете характеристика, която се използва в имоти",
};

type FeatureContract = GatewayContract<Feature, FeatureDraft, Partial<FeatureDraft>>;

const contract: Omit<FeatureContract, "setUp"> = {
  seed: [PARKING, ELEVATOR],
  create: {
    body: { name_bg: "Гараж", name_en: "", category: "exterior", icon: "", is_active: false, sort_order: 3 },
    stored: { name_bg: "Гараж", name_en: null, category: "exterior", icon: null, is_active: false, sort_order: 3 },
  },
  update: {
    body: { is_active: false, name_en: "" },
    stored: { ...PARKING, is_active: false, name_en: null },
  },
  messages,
};

const METHODS = { list: "GET", create: "POST", update: "PUT", remove: "DELETE" } as const;
const STATUSES = { validation: 400, unavailable: 500 } as const;

describeGatewayContract("featureGateway over HTTP", {
  ...contract,
  setUp: ({ seed, usedIds }) => {
    const backend = installFeaturesBackend(seed as StoredFeature[], { usedIds: usedIds && [...usedIds] });
    return {
      gateway: featureGateway,
      failNext: (operation, kind) => {
        backend.failNext(METHODS[operation], STATUSES[kind]);
      },
    };
  },
});

describeGatewayContract("in-memory gateway for features", {
  ...contract,
  setUp: ({ seed, usedIds }) => {
    const { gateway, failNext } = createInMemoryGateway<Feature, FeatureDraft, Partial<FeatureDraft>>({
      seed,
      usedIds,
      messages,
      toTerm: (id, body) => ({
        ...body,
        id,
        name_en: body.name_en || null,
        icon: body.icon || null,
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
