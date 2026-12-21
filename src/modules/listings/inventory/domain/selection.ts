/** The ids of the listings the admin ticked, in the order they were ticked. */
export type Selection = readonly number[];

export const NOTHING_SELECTED: Selection = [];

/** Ticks or unticks every listing of the page. */
export const selectPage = (visibleIds: readonly number[], checked: boolean): Selection =>
  checked ? visibleIds : NOTHING_SELECTED;

export const toggle = (selection: Selection, id: number, checked: boolean): Selection =>
  checked ? [...selection, id] : selection.filter((selected) => selected !== id);

/** Goes by the count: a page can't have more ticked listings than it shows. */
export const isWholePage = (selection: Selection, visibleIds: readonly number[]): boolean =>
  visibleIds.length > 0 && selection.length === visibleIds.length;

export const isPartOfPage = (selection: Selection, visibleIds: readonly number[]): boolean =>
  selection.length > 0 && !isWholePage(selection, visibleIds);
