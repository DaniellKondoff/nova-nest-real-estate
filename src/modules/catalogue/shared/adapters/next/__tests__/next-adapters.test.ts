// @vitest-environment node
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { CatalogueError, type CatalogueErrorKind } from "@/modules/catalogue/shared/domain";
import { errorResponse, parseId, parseWith, requiredTextSchema, slugSchema } from "..";

describe("slugSchema", () => {
  const messagesFor = (value: unknown) => slugSchema.safeParse(value).error?.issues.map((issue) => issue.message);

  it("accepts small Latin letters, digits and hyphens", () => {
    expect(slugSchema.parse("dvustaen-2")).toBe("dvustaen-2");
  });

  it("rejects other characters, also a slug of only spaces", () => {
    const invalid = ["Slug може да съдържа само малки букви, цифри и тирета"];
    expect(messagesFor("Гараж")).toEqual(invalid);
    expect(messagesFor("   ")).toEqual(invalid);
  });

  it("reports an empty slug as missing first, then as invalid", () => {
    expect(messagesFor("")).toEqual([
      "Slug е задължителен",
      "Slug може да съдържа само малки букви, цифри и тирета",
    ]);
  });
});

describe("errorResponse", () => {
  it.each<[CatalogueErrorKind, number]>([
    ["validation", 400],
    ["not-found", 404],
    ["in-use", 400],
    ["slug-taken", 400],
    ["unavailable", 500],
  ])("answers a %s error with status %i and only its message", async (kind, status) => {
    const response = errorResponse(new CatalogueError(kind, "Съобщение"));

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: "Съобщение" });
  });

  it("adds the details of invalid data", async () => {
    const response = errorResponse(new CatalogueError("validation", "Невалидни данни", { details: [{ path: ["x"] }] }));

    expect(await response.json()).toEqual({ error: "Невалидни данни", details: [{ path: ["x"] }] });
  });

  it("hides an unexpected error behind a general message", async () => {
    const response = errorResponse(new SyntaxError("Unexpected token"));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Вътрешна грешка на сървъра" });
  });
});

describe("parseId", () => {
  it("reads a number", () => {
    expect(parseId("12", "Невалиден ID")).toBe(12);
  });

  it("quirk: ignores text after the number", () => {
    expect(parseId("12abc", "Невалиден ID")).toBe(12);
  });

  it.each(["abc", "", "-"])("rejects %j with the given message", (id) => {
    expect(() => parseId(id, "Невалиден ID")).toThrow(
      expect.objectContaining({ kind: "validation", message: "Невалиден ID", details: undefined })
    );
  });
});

describe("parseWith", () => {
  const parse = parseWith(z.object({ name: z.string(), active: z.boolean().default(true) }));

  it("returns the data with its defaults and without unknown fields", () => {
    expect(parse({ name: "Гараж", extra: 1 })).toEqual({ name: "Гараж", active: true });
  });

  it("rejects invalid data and lists every issue", () => {
    expect(() => parse({ active: "да" })).toThrow(
      expect.objectContaining({
        kind: "validation",
        message: "Невалидни данни",
        details: [expect.objectContaining({ path: ["name"] }), expect.objectContaining({ path: ["active"] })],
      })
    );
  });
});

describe("requiredTextSchema", () => {
  const schema = requiredTextSchema(5, { required: "Задължително", tooLong: "Твърде дълго" });
  const messageFor = (value: string) => schema.safeParse(value).error?.issues.map((issue) => issue.message);

  it("accepts text up to the maximum length", () => {
    expect(schema.parse("Гараж")).toBe("Гараж");
  });

  it("rejects empty and too long text with its own messages", () => {
    expect(messageFor("")).toEqual(["Задължително"]);
    expect(messageFor("Гаражи")).toEqual(["Твърде дълго"]);
  });

  it("quirk: accepts text of only spaces, unlike the form", () => {
    expect(schema.parse("   ")).toBe("   ");
  });
});
