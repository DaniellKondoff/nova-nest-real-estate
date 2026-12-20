// @vitest-environment node
import { describe, expect, it } from "vitest";
import { followName, generateSlug, slugWarning, validateSlug } from "..";

describe("generateSlug", () => {
  it.each([
    ["makes text lowercase and joins its words with hyphens", "Studio 24", "studio-24"],
    ["drops punctuation and merges the spaces around it", "Tri   Chuchura 2 & (Sever)!", "tri-chuchura-2-sever"],
    ["keeps a hyphen between words", "Co-working", "co-working"],
    ["merges repeated hyphens", "a--b---c", "a-b-c"],
    ["drops spaces and hyphens around the text", " -- Center -- ", "center"],
    [
      "writes every Bulgarian letter in Latin",
      "Жълтата дюля беше щастлива, че пухът, който цъфна, замръзна като гьон",
      "zhaltata-dyulya-beshe-shtastliva-che-puhat-koyto-tsafna-zamrazna-kato-gyon",
    ],
    ["writes 'ия' at the end of a word as 'ia', but not inside one", "Лилия Лилиян", "lilia-liliyan"],
    ["mixes both alphabets", "Къщи Samara 2", "kashti-samara-2"],
    ["drops letters of other Cyrillic alphabets", "Выставка", "vstavka"],
    ["is empty when nothing is left", "(&)", ""],
  ])("%s", (_label, text, slug) => {
    expect(generateSlug(text)).toBe(slug);
  });
});

describe("followName", () => {
  it.each([
    ["fills in the first slug", "", "", "Гаражи", "garazhi"],
    ["follows the name while the slug is the suggested one", "garazhi", "Гаражи", "Гаражи 2", "garazhi-2"],
    ["keeps a slug typed by hand", "moi-garazhi", "Гаражи", "Гаражи 2", "moi-garazhi"],
    ["fills in an emptied slug again", "", "Гаражи", "Гаражи 2", "garazhi-2"],
  ])("%s", (_label, slug, previousName, name, expected) => {
    expect(followName(slug, previousName, name)).toBe(expected);
  });
});

describe("slugWarning", () => {
  it("warns when the slug of a stored term was edited", () => {
    expect(slugWarning("centar", "center")).toBe(
      "Нов slug сменя публичния адрес на страницата и старите връзки към нея спират да работят."
    );
  });

  it("says nothing for an unchanged slug or a new term", () => {
    expect(slugWarning("center", "center")).toBeUndefined();
    expect(slugWarning("center", undefined)).toBeUndefined();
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
