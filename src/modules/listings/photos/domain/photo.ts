/** A stored photo of a property, with its column names. */
export interface PropertyPhoto {
  id: number;
  url: string;
  alt_text_bg?: string | null;
  /** The main photo: the one shown on cards and first in the gallery. */
  is_primary: boolean;
  sort_order: number;
}

/** A photo to store: its file is uploaded already, its row isn't written yet. */
export interface PhotoRecord {
  url: string;
  alt_text_bg: string | null;
  is_primary: boolean;
  sort_order: number;
}

/** What the rules need to know about a picked file. A browser File is one. */
export interface PhotoFile {
  name: string;
  type: string;
  size: number;
}
