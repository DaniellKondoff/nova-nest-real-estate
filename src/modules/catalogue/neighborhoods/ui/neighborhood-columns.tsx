import type { Neighborhood } from "@/modules/catalogue/neighborhoods/domain";
import { NameCell, TextCell, type CatalogueColumn } from "@/modules/catalogue/shared/ui";

export const NEIGHBORHOOD_COLUMNS: CatalogueColumn<Neighborhood>[] = [
  { header: "Име (български)", cell: (neighborhood) => <NameCell>{neighborhood.name_bg}</NameCell> },
  { header: "Име (английски)", cell: (neighborhood) => <TextCell>{neighborhood.name_en || "—"}</TextCell> },
  {
    header: "Slug",
    cell: (neighborhood) => <div className="text-sm text-gray-900 font-mono">{neighborhood.slug}</div>,
  },
  { header: "Координати", cell: (neighborhood) => <TextCell>{coordinates(neighborhood)}</TextCell> },
];

/** Today's behaviour: a coordinate of 0 counts as missing, so the dash hides both. */
function coordinates({ center_lat, center_lng }: Neighborhood) {
  if (!center_lat || !center_lng) return <span className="text-gray-400">—</span>;
  return (
    <span className="font-mono">
      {center_lat.toFixed(4)}, {center_lng.toFixed(4)}
    </span>
  );
}
