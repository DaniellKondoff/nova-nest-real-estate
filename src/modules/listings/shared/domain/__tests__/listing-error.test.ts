// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ListingError } from "..";

describe("ListingError", () => {
  it("carries the kind, the text for the admin, the details and the cause", () => {
    const cause = new Error("db down");
    const error = new ListingError("validation", "Невалидни данни", { details: ["title_bg"], cause });

    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({ name: "ListingError", kind: "validation", message: "Невалидни данни", details: ["title_bg"], cause });
  });

  it("needs no details or cause", () => {
    expect(new ListingError("storage", "Грешка").details).toBeUndefined();
  });
});
