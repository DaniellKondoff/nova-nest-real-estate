// @vitest-environment node
import { describe, expect, it } from "vitest";
import { errorResponse } from "@/modules/listings/shared/adapters/next/responses";
import { parsePropertyId } from "@/modules/listings/shared/adapters/next/parse-property-id";
import { ListingError, type ListingErrorKind } from "@/modules/listings/shared/domain";

describe("errorResponse", () => {
  it.each<[ListingErrorKind, number]>([
    ["validation", 400],
    ["not-found", 404],
    ["unavailable", 500],
    ["storage", 500],
  ])("answers a %s error with its message and status %i", async (kind, status) => {
    const response = errorResponse(new ListingError(kind, "Съобщение", { cause: new Error("why") }));

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: "Съобщение" });
  });

  it("passes on what was invalid", async () => {
    const response = errorResponse(new ListingError("validation", "Невалидни данни", { details: [{ path: ["floor"] }] }));

    expect(await response.json()).toEqual({ error: "Невалидни данни", details: [{ path: ["floor"] }] });
  });

  it("hides an unexpected error", async () => {
    const response = errorResponse(new SyntaxError("Unexpected end of JSON input"));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Вътрешна грешка на сървъра" });
  });
});

describe("parsePropertyId", () => {
  it("reads a number, also with text after it", () => {
    expect(parsePropertyId("12")).toBe(12);
    expect(parsePropertyId("12abc")).toBe(12);
  });

  it("refuses anything else", () => {
    expect(() => parsePropertyId("abc")).toThrow(expect.objectContaining({ kind: "validation", message: "Невалиден ID на имот" }));
  });
});
