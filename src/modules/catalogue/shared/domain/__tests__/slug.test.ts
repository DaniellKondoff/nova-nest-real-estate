// @vitest-environment node
import { describe, expect, it } from "vitest";
import { generateSlug, validateSlug } from "..";

describe("generateSlug", () => {
  it.each([
    ["makes text lowercase and joins its words with hyphens", "Studio 24", "studio-24"],
    ["drops punctuation and merges the spaces around it", "Tri   Chuchura 2 & (Sever)!", "tri-chuchura-2-sever"],
    ["keeps a hyphen between words", "Co-working", "co-working"],
    ["merges repeated hyphens", "a--b---c", "a-b-c"],
    ["drops spaces and hyphens around the text", " -- Center -- ", "center"],
    ["drops Cyrillic letters", "Самара Samara", "samara"],
    ["is empty when nothing is left", "Самара", ""],
  ])("%s", (_label, text, slug) => {
    expect(generateSlug(text)).toBe(slug);
  });
});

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
