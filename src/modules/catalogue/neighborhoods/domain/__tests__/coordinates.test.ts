// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseCoordinates, validateCoordinates } from "..";

const INCOMPLETE = "Ако е предоставена една координата, трябва да бъдат предоставени и двете";
const LATITUDE_INVALID = "Невалидна ширина (трябва да бъде между -90 и 90)";
const LONGITUDE_INVALID = "Невалидна дължина (трябва да бъде между -180 и 180)";

const validate = (center_lat: string, center_lng: string) => validateCoordinates({ center_lat, center_lng });

describe("validateCoordinates", () => {
  it.each([
    ["both empty", "", ""],
    ["both only spaces", "  ", " "],
    ["a point in Stara Zagora", "42.4258", "25.6345"],
    ["zeros", "0", "0"],
    ["the upper limits", "90", "180"],
    ["the lower limits", "-90", "-180"],
  ])("accepts %s, with no field in the result", (_label, lat, lng) => {
    expect(validate(lat, lng)).toStrictEqual({});
  });

  it.each([
    ["only a latitude", "42.4258", ""],
    ["only a longitude", "", "25.6345"],
    ["a longitude of only spaces", "42.4258", "  "],
    ["a lone latitude that is also out of range", "95", ""],
  ])("puts the same message on both fields for %s", (_label, lat, lng) => {
    expect(validate(lat, lng)).toEqual({ center_lat: INCOMPLETE, center_lng: INCOMPLETE });
  });

  it.each([["90.01"], ["-90.01"], ["север"]])("rejects a latitude of %s", (lat) => {
    expect(validate(lat, "25.6345")).toStrictEqual({ center_lat: LATITUDE_INVALID });
  });

  it.each([["180.01"], ["-180.01"], ["изток"]])("rejects a longitude of %s", (lng) => {
    expect(validate("42.4258", lng)).toStrictEqual({ center_lng: LONGITUDE_INVALID });
  });

  it("reports both coordinates when both are out of range", () => {
    expect(validate("91", "181")).toEqual({ center_lat: LATITUDE_INVALID, center_lng: LONGITUDE_INVALID });
  });
});

describe("parseCoordinates", () => {
  it("turns two filled-in fields into numbers", () => {
    expect(parseCoordinates({ center_lat: "42.4258", center_lng: "-25.5" })).toEqual({
      center_lat: 42.4258,
      center_lng: -25.5,
    });
  });

  it("keeps a typed 0", () => {
    expect(parseCoordinates({ center_lat: "0", center_lng: "0" })).toEqual({ center_lat: 0, center_lng: 0 });
  });

  it.each([
    ["both are empty", "", ""],
    ["the latitude is missing", "", "25.6345"],
    ["the longitude is missing", "42.4258", ""],
    ["one is only spaces", "42.4258", "  "],
  ])("gives nothing when %s", (_label, center_lat, center_lng) => {
    expect(parseCoordinates({ center_lat, center_lng })).toBeUndefined();
  });
});
