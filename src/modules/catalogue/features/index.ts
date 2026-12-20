/** Public API of the Features context for browser code. Route handlers import from server.ts. */
export type { Feature, FeatureCategory, FeatureDraft } from "./domain";
export { FEATURE_CATEGORIES, FEATURE_CATEGORY_LABELS } from "./domain";
export { FeaturesManager } from "./ui/FeaturesManager";
