import { FEATURE_CATEGORY_LABELS, type Feature } from "@/modules/catalogue/features/domain";
import {
  ActivationToggle,
  IconNameCell,
  NameCell,
  TextCell,
  type CatalogueColumn,
} from "@/modules/catalogue/shared/ui";

export const featureColumns = (onToggleActive: (feature: Feature) => void): CatalogueColumn<Feature>[] => [
  { header: "Икона", cell: (feature) => <IconNameCell icon={feature.icon} /> },
  { header: "Име (български)", cell: (feature) => <NameCell>{feature.name_bg}</NameCell> },
  { header: "Име (английски)", cell: (feature) => <TextCell>{feature.name_en || "—"}</TextCell> },
  {
    header: "Категория",
    cell: (feature) => (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
        {FEATURE_CATEGORY_LABELS[feature.category]}
      </span>
    ),
  },
  { header: "Сортиращ ред", cell: (feature) => <TextCell>{feature.sort_order}</TextCell> },
  {
    header: "Статус",
    cell: (feature) => <ActivationToggle isActive={feature.is_active} onToggle={() => onToggleActive(feature)} />,
  },
];
