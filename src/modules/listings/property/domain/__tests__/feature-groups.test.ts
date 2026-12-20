// @vitest-environment node
import { describe, expect, it } from "vitest";
import { groupFeatures } from "..";

const feature = (id: number, category: string) => ({ id, category });
const CATEGORIES = [
  { key: "interior", label: "Интериор" },
  { key: "exterior", label: "Екстериор" },
  { key: "location", label: "Локация" },
];

describe("groupFeatures", () => {
  it("has the order and the labels of the categories, and keeps the order of the list inside a group", () => {
    const features = [feature(1, "exterior"), feature(2, "interior"), feature(3, "exterior")];

    expect(groupFeatures(features, CATEGORIES)).toEqual([
      { key: "interior", label: "Интериор", features: [feature(2, "interior")] },
      { key: "exterior", label: "Екстериор", features: [feature(1, "exterior"), feature(3, "exterior")] },
    ]);
  });

  it("has no groups without features", () => {
    expect(groupFeatures([], CATEGORIES)).toEqual([]);
  });
});
