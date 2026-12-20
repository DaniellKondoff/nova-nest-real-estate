// @vitest-environment node
import { describe, expect, it } from "vitest";
import { groupFeatures } from "..";

const feature = (id: number, category: string) => ({ id, category });

describe("groupFeatures", () => {
  it("keeps the order of the list inside a group, and puts a group where its first feature is", () => {
    const groups = groupFeatures([feature(1, "exterior"), feature(2, "interior"), feature(3, "exterior")]);

    expect(groups).toEqual([
      { key: "exterior", label: "Екстериор", features: [feature(1, "exterior"), feature(3, "exterior")] },
      { key: "interior", label: "Интериор", features: [feature(2, "interior")] },
    ]);
  });

  it("quirk: names four groups in Bulgarian and shows the key of any other", () => {
    const keys = ["interior", "exterior", "building", "location", "buildingType"];

    expect(groupFeatures(keys.map((key, id) => feature(id, key))).map((group) => group.label)).toEqual([
      "Интериор",
      "Екстериор",
      "Сграда",
      "Локация",
      "buildingType",
    ]);
  });

  it("has no groups without features", () => {
    expect(groupFeatures([])).toEqual([]);
  });
});
