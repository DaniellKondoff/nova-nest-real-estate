// @vitest-environment node
import { describe, expect, it } from "vitest";
import { CatalogueError } from "..";

describe("CatalogueError", () => {
  it("is an Error that carries its kind and the message for the admin", () => {
    const error = new CatalogueError("not-found", "Характеристиката не е намерена");

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(CatalogueError);
    expect(error.kind).toBe("not-found");
    expect(error.message).toBe("Характеристиката не е намерена");
    expect(String(error)).toBe("CatalogueError: Характеристиката не е намерена");
  });
});
