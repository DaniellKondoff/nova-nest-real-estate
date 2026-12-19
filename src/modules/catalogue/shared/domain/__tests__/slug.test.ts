// @vitest-environment node
import { describe, expect, it } from "vitest";
import { validateSlug } from "..";

describe("validateSlug", () => {
  it.each([["apartamenti"], ["az-09"], ["a"], ["-"]])("accepts '%s'", (slug) => {
    expect(validateSlug(slug)).toBeUndefined();
  });

  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
  ])("asks for a value when the slug is %s", (_label, slug) => {
    expect(validateSlug(slug)).toBe("Slug е задължителен");
  });

  it.each([
    ["a capital first letter", "Garazhi"],
    ["a Cyrillic last letter", "garazhи"],
    ["a space in the middle", "novi garazhi"],
    ["surrounding spaces", " garazhi "],
    ["an underscore", "novi_garazhi"],
  ])("rejects a slug with %s", (_label, slug) => {
    expect(validateSlug(slug)).toBe("Slug може да съдържа само малки букви, цифри и тирета");
  });
});
