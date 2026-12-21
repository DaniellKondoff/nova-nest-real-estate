export interface CategoryOption {
  id: number;
  name: string;
}

/** The categories the admin can filter by, in their own order. */
export interface CategoryOptions {
  list(): Promise<CategoryOption[]>;
}
