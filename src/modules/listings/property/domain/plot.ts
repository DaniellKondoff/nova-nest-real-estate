const PLOT_NAMES = ["Парцел", "Парцели"];

/** Whether properties of this category are land without a building. Today only the Bulgarian name tells. */
export const isPlotCategory = (category: { name_bg: string } | undefined): boolean =>
  category !== undefined && PLOT_NAMES.includes(category.name_bg);
