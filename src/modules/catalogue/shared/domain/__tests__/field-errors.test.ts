// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasErrors, type FieldErrors } from "..";

type Draft = { name_bg: string; sort_order: number };

const hasDraftErrors = (errors: FieldErrors<Draft>) => hasErrors(errors);

describe("hasErrors", () => {
  it("is false when no field has a message", () => {
    expect(hasDraftErrors({})).toBe(false);
  });

  it("is true when any field has a message", () => {
    expect(hasDraftErrors({ name_bg: undefined, sort_order: "Невалидна стойност" })).toBe(true);
  });

  it("ignores a field whose error was cleared", () => {
    expect(hasDraftErrors({ name_bg: undefined })).toBe(false);
  });
});
