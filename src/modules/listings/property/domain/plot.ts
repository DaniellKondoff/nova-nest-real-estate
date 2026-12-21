/** The slug the category of plots has in the database. Landing pages look it up by the same slug (lib/seo/landing.ts). */
const PLOT_SLUG = "parcel";

/** Whether properties of this category are land without a building. The admin can rename the category freely. */
export const isPlotCategory = (category: { slug: string } | undefined): boolean => category?.slug === PLOT_SLUG;
