// @vitest-environment node
import { describe, expect, it } from "vitest";
import { bulkRemovalResponse, parseBulkIds } from "../removal-bodies";

describe("parseBulkIds", () => {
  it("reads numbers, also written as text", () => {
    expect(parseBulkIds({ propertyIds: [1, "2", "3abc"] })).toEqual([1, 2, 3]);
  });

  it("quirk: silently leaves out what isn't a number", () => {
    expect(parseBulkIds({ propertyIds: [1, "abc", null] })).toEqual([1]);
  });

  it.each([{}, { propertyIds: [] }, { propertyIds: "1" }])("asks for ids when there are none (%j)", (body) => {
    expect(() => parseBulkIds(body)).toThrow(
      expect.objectContaining({ kind: "validation", message: "Моля предоставете ID на имоти за изтриване" })
    );
  });

  it("refuses a list without a single number", () => {
    expect(() => parseBulkIds({ propertyIds: ["abc"] })).toThrow(
      expect.objectContaining({ kind: "validation", message: "Невалидни ID на имоти" })
    );
  });
});

describe("bulkRemovalResponse", () => {
  it.each([
    [{ requested: 3, deleted: 3 }, 200, { success: true, deleted: 3, message: "Успешно изтрити 3 имота" }],
    [{ requested: 3, deleted: 2 }, 200, { success: true, deleted: 2, failed: 1, message: "Изтрити 2 от 3 имота" }],
    [{ requested: 3, deleted: 0 }, 500, { error: "Грешка при изтриване на имотите", failed: 3 }],
  ])("answers %j", async (result, status, body) => {
    const response = bulkRemovalResponse(result);

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual(body);
  });
});
