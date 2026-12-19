// @vitest-environment node
import { describe, expect, it } from "vitest";
import { validateRequiredText } from "..";

const MESSAGES = { required: "Името е задължително", tooLong: "Името е твърде дълго" };

const validate = (value: string) => validateRequiredText(value, 5, MESSAGES);

describe("validateRequiredText", () => {
  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
    ["whitespace over the maximum", "      "],
  ])("asks for a value when the text is %s", (_label, value) => {
    expect(validate(value)).toBe("Името е задължително");
  });

  it("accepts text of exactly the maximum length", () => {
    expect(validate("Гараж")).toBeUndefined();
  });

  it("rejects text one character over the maximum", () => {
    expect(validate("Гаражи")).toBe("Името е твърде дълго");
  });

  it("counts surrounding spaces towards the maximum", () => {
    expect(validate(" Вила ")).toBe("Името е твърде дълго");
  });
});
