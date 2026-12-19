import type { Category } from "@/modules/catalogue/categories/domain";
import {
  ActivationToggle,
  IconNameCell,
  NameCell,
  TextCell,
  type CatalogueColumn,
} from "@/modules/catalogue/shared/ui";

export const categoryColumns = (onToggleActive: (category: Category) => void): CatalogueColumn<Category>[] => [
  { header: "Икона", cell: (category) => <IconNameCell icon={category.icon} /> },
  { header: "Име (български)", cell: (category) => <NameCell>{category.name_bg}</NameCell> },
  { header: "Име (английски)", cell: (category) => <TextCell>{category.name_en || "—"}</TextCell> },
  { header: "Slug", cell: (category) => <div className="text-sm text-gray-900 font-mono">{category.slug}</div> },
  {
    header: "Статус",
    cell: (category) => <ActivationToggle isActive={category.is_active} onToggle={() => onToggleActive(category)} />,
  },
];
